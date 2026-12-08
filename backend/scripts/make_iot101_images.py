"""สร้างภาพประกอบคำถามแบบเลือกรูป IoT 101 (B-12) — ภาพวาดเชิงสัญลักษณ์ ไม่มีชื่ออุปกรณ์ในภาพ (กันเฉลย)"""
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import Circle, FancyBboxPatch, Rectangle, Wedge, Polygon

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
W, H = 6.4, 4.8
BG = "#F4F7F6"


def canvas(bg=BG):
    fig = plt.figure(figsize=(W, H), dpi=100)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, 640)
    ax.set_ylim(0, 480)
    ax.set_aspect("equal")
    ax.axis("off")
    fig.patch.set_facecolor(bg)
    return fig, ax


def save(fig, name):
    fig.savefig(OUT / name, facecolor=fig.get_facecolor())
    plt.close(fig)


def rbox(ax, x, y, w, h, fc, ec="none", r=8, lw=1.5, z=1):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}",
                                fc=fc, ec=ec, lw=lw, zorder=z))


def pins(ax, x, y, n, gap=22, length=40, color="#C9CDD2", down=True):
    for i in range(n):
        px = x + i * gap
        ax.add_patch(Rectangle((px - 3, y - length if down else y), 6, length, fc=color, ec="#8A9096", lw=0.8, zorder=0))


def holes(ax, pts, r=7):
    for (x, y) in pts:
        ax.add_patch(Circle((x, y), r, fc=BG, ec="#C8A951", lw=2, zorder=3))


# --------------------------------------------------------------- sensors
def ultrasonic():
    fig, ax = canvas()
    rbox(ax, 110, 140, 420, 200, "#1F5FA8", "#174A85", r=10, lw=2)
    holes(ax, [(128, 158), (512, 158), (128, 322), (512, 322)], r=6)
    for cx in (220, 420):
        ax.add_patch(Circle((cx, 240), 78, fc="#D4D8DC", ec="#9AA1A8", lw=3, zorder=2))
        ax.add_patch(Circle((cx, 240), 62, fc="#2B2F33", zorder=3))
        for k in range(-4, 5):
            for j in range(-4, 5):
                if k * k + j * j <= 14:
                    ax.add_patch(Circle((cx + k * 11, 240 + j * 11), 3.2, fc="#5A6068", zorder=4))
    rbox(ax, 290, 290, 60, 30, "#C0C4C8", "#8A9096", r=3, z=3)
    pins(ax, 287, 140, 4, gap=22)
    save(fig, "ultrasonic_sensor.png")


def pir():
    fig, ax = canvas()
    rbox(ax, 200, 120, 240, 160, "#2F7D3A", "#23622D", r=8, lw=2)
    holes(ax, [(218, 138), (422, 138)], r=6)
    ax.add_patch(Wedge((320, 270), 120, 0, 180, fc="#FBFBFB", ec="#C9CDD2", lw=3, zorder=3))
    for i, rr in enumerate(range(30, 120, 22)):
        ax.add_patch(Wedge((320, 270), rr, 0, 180, width=1.6, fc="#DADDE0", zorder=4))
    for ang in np.linspace(20, 160, 8):
        a = np.radians(ang)
        ax.plot([320, 320 + 118 * np.cos(a)], [270, 270 + 118 * np.sin(a)], color="#DADDE0", lw=1.4, zorder=4)
    for cx in (250, 390):
        ax.add_patch(Circle((cx, 160), 14, fc="#F28C28", ec="#B5651D", lw=2, zorder=3))
        ax.add_patch(Rectangle((cx - 3, 154), 6, 12, fc="#FFFFFF", zorder=4))
    pins(ax, 298, 120, 3, gap=22)
    save(fig, "pir_sensor.png")


def dht22():
    fig, ax = canvas()
    rbox(ax, 230, 140, 180, 250, "#FAFAFA", "#C9CDD2", r=10, lw=3)
    rbox(ax, 250, 210, 140, 160, "#E9ECEE", "#C9CDD2", r=4, lw=1.5, z=2)
    for row in range(7):
        for col in range(5):
            ax.add_patch(Rectangle((260 + col * 26, 220 + row * 21), 18, 12, fc="#FFFFFF", ec="#C9CDD2", lw=1, zorder=3))
    ax.add_patch(Circle((320, 170), 10, fc="#E9ECEE", ec="#C9CDD2", lw=1.5, zorder=3))
    pins(ax, 287, 140, 4, gap=22, length=70)
    save(fig, "dht22_sensor.png")


# --------------------------------------------------------------- boards
def esp32():
    fig, ax = canvas()
    rbox(ax, 150, 110, 340, 260, "#1E1E1E", "#000000", r=8, lw=2)
    for i in range(16):
        y = 128 + i * 15.5
        ax.add_patch(Circle((165, y), 4, fc="#C8A951", zorder=3))
        ax.add_patch(Circle((475, y), 4, fc="#C8A951", zorder=3))
    rbox(ax, 220, 170, 170, 150, "#C9CDD2", "#8A9096", r=4, lw=2, z=3)
    ax.add_patch(Circle((240, 300), 5, fc="#8A9096", zorder=4))
    ant_x = 390
    rbox(ax, ant_x, 160, 70, 170, "#262626", "#3A3A3A", r=3, z=2)
    path = []
    for i in range(6):
        y = 175 + i * 24
        path += [(ant_x + 12, y), (ant_x + 58, y), (ant_x + 58, y + 12), (ant_x + 12, y + 12)]
    xs, ys = zip(*path)
    ax.plot(xs, ys, color="#C8A951", lw=3, zorder=3)
    rbox(ax, 100, 215, 70, 50, "#BFC4C9", "#8A9096", r=6, lw=2, z=4)
    ax.add_patch(Rectangle((112, 232), 46, 16, fc="#2B2F33", zorder=5))
    for x in (235, 300):
        rbox(ax, x, 125, 40, 26, "#3A3A3A", "#8A9096", r=3, z=3)
    ax.add_patch(Circle((370, 138), 6, fc="#E53935", zorder=4))
    save(fig, "esp32_board.png")


def relay():
    fig, ax = canvas()
    rbox(ax, 130, 130, 380, 220, "#1F5FA8", "#174A85", r=8, lw=2)
    rbox(ax, 250, 170, 170, 140, "#2A78C8", "#174A85", r=4, lw=2, z=3)
    for k in range(4):
        ax.plot([270, 400], [270 - k * 14, 270 - k * 14], color="#5E9BDA", lw=2, zorder=4)
    for i in range(3):
        cx = 470
        cy = 185 + i * 50
        rbox(ax, cx - 28, cy - 22, 56, 44, "#1565C0", "#0D47A1", r=3, z=3)
        ax.add_patch(Circle((cx, cy), 14, fc="#C9CDD2", ec="#8A9096", lw=2, zorder=4))
        ax.plot([cx - 9, cx + 9], [cy, cy], color="#6B7280", lw=3, zorder=5)
    pins(ax, 155, 240, 3, gap=0.01, length=0)
    for i in range(3):
        ax.add_patch(Rectangle((100, 200 + i * 30), 40, 8, fc="#C9CDD2", ec="#8A9096", zorder=2))
    ax.add_patch(Circle((190, 300), 8, fc="#E53935", zorder=4))
    ax.add_patch(Circle((190, 170), 12, fc="#1E1E1E", zorder=4))
    save(fig, "relay_module.png")


def solar_controller():
    fig, ax = canvas()
    rbox(ax, 140, 110, 360, 260, "#E6E9EC", "#9AA1A8", r=14, lw=3)
    rbox(ax, 230, 270, 180, 70, "#B7D6A8", "#6E8F62", r=6, lw=2, z=3)
    for i, x in enumerate((250, 300, 350)):
        ax.add_patch(Rectangle((x, 290), 30, 34, fc="none", ec="#2F4F2A", lw=2.5, zorder=4))
    icons_y = 200
    # แผงโซลาร์
    ax.add_patch(Polygon([(180, icons_y - 15), (240, icons_y - 15), (230, icons_y + 20), (190, icons_y + 20)],
                         fc="#2E4A7A", ec="#1C2E4D", lw=2, zorder=3))
    for t in (0.33, 0.66):
        ax.plot([190 + 40 * t + 0 * t, 180 + 60 * t], [icons_y + 20, icons_y - 15], color="#8FA8D6", lw=1, zorder=4)
    # แบตเตอรี่
    rbox(ax, 290, icons_y - 15, 60, 34, "#3A3A3A", "#1E1E1E", r=3, z=3)
    ax.add_patch(Rectangle((300, icons_y + 19), 10, 6, fc="#3A3A3A", zorder=3))
    ax.add_patch(Rectangle((330, icons_y + 19), 10, 6, fc="#3A3A3A", zorder=3))
    # หลอดไฟ (โหลด)
    ax.add_patch(Circle((430, icons_y + 5), 18, fc="#FFD54F", ec="#C9A227", lw=2, zorder=3))
    ax.add_patch(Rectangle((422, icons_y - 22), 16, 12, fc="#9AA1A8", zorder=3))
    for i in range(6):
        x = 170 + i * 52
        ax.add_patch(Rectangle((x, 125), 40, 30, fc="#2B2F33", zorder=3))
        ax.add_patch(Circle((x + 20, 140), 9, fc="#C9CDD2", ec="#8A9096", zorder=4))
    for x in (170, 470):
        ax.add_patch(Circle((x, 340), 9, fc="#C9CDD2", ec="#8A9096", lw=1.5, zorder=3))
    save(fig, "solar_controller.png")


# --------------------------------------------------------------- screens
def window(ax, x, y, w, h, body, bar="#DADDE0"):
    rbox(ax, x, y, w, h, body, "#9AA1A8", r=10, lw=2)
    ax.add_patch(Rectangle((x + 1, y + h - 34), w - 2, 32, fc=bar, zorder=2))
    for i, c in enumerate(("#FF5F57", "#FEBC2E", "#28C840")):
        ax.add_patch(Circle((x + 22 + i * 20, y + h - 18), 6, fc=c, zorder=3))


def ide():
    fig, ax = canvas()
    window(ax, 40, 40, 560, 400, "#1E1E2E", bar="#2A2A3C")
    rbox(ax, 41, 41, 120, 364, "#252537", r=0, z=2)
    for i in range(9):
        ax.add_patch(Rectangle((58, 370 - i * 32), 70 + (i % 3) * 12, 10, fc="#4A4A66", zorder=3))
    lines = [
        [("#C678DD", 40), ("#61AFEF", 90)],
        [("#E5C07B", 60), ("#ABB2BF", 30), ("#98C379", 110)],
        [("#ABB2BF", 20), ("#C678DD", 30), ("#61AFEF", 70)],
        [("#ABB2BF", 40), ("#D19A66", 50), ("#ABB2BF", 60)],
        [("#ABB2BF", 40), ("#98C379", 140)],
        [],
        [("#C678DD", 40), ("#61AFEF", 60), ("#ABB2BF", 30)],
        [("#ABB2BF", 40), ("#E06C75", 80), ("#ABB2BF", 30)],
        [("#ABB2BF", 60), ("#D19A66", 40)],
        [("#7F848E", 200)],
    ]
    for i, segs in enumerate(lines):
        y = 370 - i * 30
        ax.text(178, y, str(i + 1), color="#5C6370", fontsize=9, family="DejaVu Sans Mono", va="center", ha="right", zorder=3)
        x = 195 + (20 if i in (2, 3, 4, 7, 8) else 0)
        for color, wlen in segs:
            ax.add_patch(Rectangle((x, y - 5), wlen, 10, fc=color, zorder=3))
            x += wlen + 10
    save(fig, "ide_screenshot.png")


def terminal():
    fig, ax = canvas()
    window(ax, 40, 40, 560, 400, "#0C0C0C", bar="#2B2B2B")
    rows = [
        "C:\\> ping 192.168.1.20",
        "Reply from 192.168.1.20: bytes=32 time=4ms",
        "Reply from 192.168.1.20: bytes=32 time=3ms",
        "Reply from 192.168.1.20: bytes=32 time=5ms",
        "",
        "C:\\> ipconfig",
        "   IPv4 Address . . . : 192.168.1.15",
        "   Subnet Mask  . . . : 255.255.255.0",
        "",
        "C:\\> _",
    ]
    for i, t in enumerate(rows):
        ax.text(62, 375 - i * 30, t, color="#D4D4D4", fontsize=11, family="DejaVu Sans Mono", va="center", zorder=3)
    save(fig, "terminal_cli.png")


def dashboard():
    fig = plt.figure(figsize=(W, H), dpi=100)
    fig.patch.set_facecolor("#0F1B2D")
    card = "#18283F"
    # เกจ 3 ตัว
    for i, (val, color) in enumerate(((0.62, "#4FC3F7"), (0.38, "#81C784"), (0.81, "#FFB74D"))):
        ax = fig.add_axes([0.04 + i * 0.16, 0.56, 0.14, 0.38])
        ax.set_facecolor(card)
        ax.set_xlim(-1.3, 1.3); ax.set_ylim(-0.6, 1.4); ax.axis("off")
        ax.add_patch(FancyBboxPatch((-1.25, -0.55), 2.5, 1.9, boxstyle="round,pad=0,rounding_size=0.15", fc=card, ec="none"))
        ax.add_patch(Wedge((0, 0), 1, 0, 180, width=0.25, fc="#2C3E57"))
        ax.add_patch(Wedge((0, 0), 1, 180 - 180 * val, 180, width=0.25, fc=color))
        ax.text(0, 0.05, f"{int(val * 100)}", color="white", ha="center", fontsize=14, weight="bold")
    # สถานะอุปกรณ์
    ax = fig.add_axes([0.52, 0.56, 0.44, 0.38]); ax.axis("off")
    ax.set_xlim(0, 10); ax.set_ylim(0, 10)
    ax.add_patch(FancyBboxPatch((0, 0), 10, 10, boxstyle="round,pad=0,rounding_size=0.5", fc=card, ec="none"))
    for r, c in enumerate(("#66BB6A", "#66BB6A", "#FFA726", "#66BB6A")):
        ax.add_patch(Circle((1.2, 8.2 - r * 2.1), 0.45, fc=c))
        ax.add_patch(Rectangle((2.2, 7.9 - r * 2.1), 4 + (r % 2) * 1.5, 0.6, fc="#3A4E6B"))
    # กราฟแนวโน้ม
    ax = fig.add_axes([0.04, 0.06, 0.6, 0.44])
    ax.set_facecolor(card)
    t = np.linspace(0, 24, 120)
    ax.plot(t, 28 + 3 * np.sin(t / 24 * 2 * np.pi - 1.5), color="#4FC3F7", lw=2)
    ax.plot(t, 60 - 8 * np.sin(t / 24 * 2 * np.pi - 1.5), color="#81C784", lw=2)
    ax.tick_params(colors="#8FA3BF", labelsize=7)
    for s in ax.spines.values():
        s.set_color("#2C3E57")
    ax.grid(color="#2C3E57", lw=0.6)
    # แผนผังระบบ
    ax = fig.add_axes([0.67, 0.06, 0.29, 0.44]); ax.axis("off")
    ax.set_xlim(0, 10); ax.set_ylim(0, 10)
    ax.add_patch(FancyBboxPatch((0, 0), 10, 10, boxstyle="round,pad=0,rounding_size=0.5", fc=card, ec="none"))
    nodes = [(2, 7.5), (8, 7.5), (5, 5), (2, 2.5), (8, 2.5)]
    for a, b in ((0, 2), (1, 2), (2, 3), (2, 4)):
        ax.plot([nodes[a][0], nodes[b][0]], [nodes[a][1], nodes[b][1]], color="#4FC3F7", lw=1.5)
    for (x, y) in nodes:
        ax.add_patch(Circle((x, y), 0.8, fc="#2C3E57", ec="#4FC3F7", lw=1.5))
    fig.savefig(OUT / "iot_dashboard_mockup.png", facecolor=fig.get_facecolor())
    plt.close(fig)


# --------------------------------------------------------------- charts
def chart(name, y):
    fig, ax = plt.subplots(figsize=(W, H), dpi=100)
    fig.patch.set_facecolor("white")
    t = np.linspace(0, 72, len(y))
    ax.plot(t, y, color="#1565C0", lw=2)
    ax.set_xlim(0, 72)
    ax.set_ylim(-5, 60)
    ax.set_xticks(range(0, 73, 12))
    ax.grid(color="#E3E7EA", lw=0.8)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    ax.tick_params(labelsize=9, colors="#4B5563")
    fig.tight_layout()
    fig.savefig(OUT / name)
    plt.close(fig)


def charts():
    n = 360
    t = np.linspace(0, 72, n)
    rng = np.random.default_rng(7)
    base = 28 + 6 * np.sin(t / 24 * 2 * np.pi - 1.6)
    chart("normal_sine_wave.png", base)
    spiky = base + rng.normal(0, 0.6, n)
    spiky[200:206] += np.array([8, 18, 26, 22, 10, 3])
    spiky[290:293] -= np.array([10, 20, 9])
    chart("anomaly_spike_chart.png", spiky)
    chart("flat_zero_line.png", np.zeros(n))


if __name__ == "__main__":
    for f in (ultrasonic, pir, dht22, esp32, relay, solar_controller, ide, terminal, dashboard, charts):
        f()
    print(sorted(p.name for p in OUT.glob("*.png")))
