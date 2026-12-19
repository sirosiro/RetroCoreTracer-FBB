// @intent:responsibility Scenario verification firmware bridging /dev/uio0 17-register MMIO and UNIX socket daemon
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <signal.h>
#include <unistd.h>
#include <fcntl.h>
#include <sys/mman.h>
#include <sys/socket.h>
#include <sys/un.h>

#if __has_include("vfpga_device_config.h")
#include "vfpga_device_config.h"
#endif

#ifndef FBB_DEV_PATH_VFPGA_Z80
#define FBB_DEV_PATH_VFPGA_Z80 "/dev/uio0"
#endif

#define Z80_REG_SIZE  0x1000
#define Z80_SOCK_PATH "/tmp/rct_z80.sock"

#define REG_CTRL   0x00
#define REG_STATUS 0x04
#define REG_CMD    0x08
#define REG_CYCLES 0x0C

static volatile sig_atomic_t g_running = 1;

static void handle_sig(int sig) {
    (void)sig;
    g_running = 0;
}

static int daemon_smoke_check(void) {
    int sfd = socket(AF_UNIX, SOCK_STREAM, 0);
    if (sfd < 0) return 0;
    struct sockaddr_un addr;
    memset(&addr, 0, sizeof(addr));
    addr.sun_family = AF_UNIX;
    strncpy(addr.sun_path, Z80_SOCK_PATH, sizeof(addr.sun_path) - 1);
    if (connect(sfd, (struct sockaddr *)&addr, sizeof(addr)) != 0) {
        close(sfd);
        return 0;
    }
    const char *req = "{\"cmd\":\"state\"}\n";
    ssize_t wn = write(sfd, req, strlen(req));
    char buf[1024];
    ssize_t rn = (wn > 0) ? read(sfd, buf, sizeof(buf) - 1) : -1;
    close(sfd);
    if (rn > 0) {
        buf[rn] = '\0';
        printf("[RetroCoreTracer-Scenario] Daemon state snapshot OK (%zd bytes)\n", rn);
        return 1;
    }
    return 0;
}

int main(int argc, char *argv[]) {
    (void)argc;
    (void)argv;
    signal(SIGINT, handle_sig);
    signal(SIGTERM, handle_sig);

    int interactive = 0;
    const char *env_i = getenv("VFPGA_INTERACTIVE");
    if (env_i && (strcmp(env_i, "1") == 0 || strcmp(env_i, "true") == 0)) {
        interactive = 1;
    }

    printf("[RetroCoreTracer-Scenario] Initializing Z80 Studio Scenario Firmware...\n");

    int fd = open(FBB_DEV_PATH_VFPGA_Z80, O_RDWR);
    if (fd < 0 && strcmp(FBB_DEV_PATH_VFPGA_Z80, "/dev/uio0") != 0) {
        fd = open("/dev/uio0", O_RDWR);
    }
    if (fd < 0) {
        perror("[RetroCoreTracer-Scenario] Failed to open UIO device");
        return 1;
    }

    volatile uint32_t *regs = (volatile uint32_t *)mmap(NULL, Z80_REG_SIZE,
                                                        PROT_READ | PROT_WRITE,
                                                        MAP_SHARED, fd, 0);
    if (regs == MAP_FAILED) {
        perror("[RetroCoreTracer-Scenario] mmap failed");
        close(fd);
        return 1;
    }

    printf("[RetroCoreTracer-Scenario] MMIO mapped at %p (%s)\n", (void *)regs, FBB_DEV_PATH_VFPGA_Z80);

    regs[REG_CTRL / 4] = 0x01; /* Enable Tracer Bridge */
    regs[REG_CMD / 4]  = 0x10; /* Start default program */

    printf("[RetroCoreTracer-Scenario] Controller started. CTRL=0x%08X, CMD=0x%08X\n",
           regs[REG_CTRL / 4], regs[REG_CMD / 4]);

    if (daemon_smoke_check()) {
        regs[REG_STATUS / 4] = 0x01;
    }

    if (interactive) {
        printf("[RetroCoreTracer-Scenario] Interactive lab mode active (keeping daemon & MMIO alive until SIGINT/SIGTERM).\n");
        fflush(stdout);
        while (g_running) {
            sleep(1);
        }
    } else {
        for (int i = 0; i < 3 && g_running; i++) {
            regs[REG_CYCLES / 4] = (uint32_t)(i * 4);
            printf("[RetroCoreTracer-Scenario] Heartbeat #%d: Cycles = %u\n", i + 1, regs[REG_CYCLES / 4]);
            usleep(200000);
        }
    }

    printf("[RetroCoreTracer-Scenario] Z80 Studio Scenario Firmware Shutdown Cleanly.\n");

    munmap((void *)regs, Z80_REG_SIZE);
    close(fd);
    return 0;
}
