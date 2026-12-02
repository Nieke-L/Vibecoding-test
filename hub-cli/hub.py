#!/usr/bin/env python3
import hashlib, json, os, random, select, shlex, sys, time

CONFIG = {"username": "admin", "password": "changeme"}

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, "hub_data.json")
DEFAULT_WHEEL = ["Coffee", "Stretch", "5 min break", "Deep work", "Snack", "Walk"]

_buf = b""

def read_line(timeout=1.0):
    global _buf
    while b"\n" not in _buf:
        try:
            r, _, _ = select.select([0], [], [], timeout)
        except Exception:
            return "quit"
        if not r:
            return None
        try:
            chunk = os.read(0, 4096)
        except OSError:
            return "quit"
        if not chunk:
            if _buf:
                line, _buf = _buf, b""
                return line.decode(errors="replace").strip()
            return "quit"
        _buf += chunk
    line, _buf = _buf.split(b"\n", 1)
    return line.decode(errors="replace").strip()

def prompt_line(prompt):
    sys.stdout.write(prompt)
    sys.stdout.flush()
    return read_line(None) or ""

def read_secret(prompt):
    sys.stdout.write(prompt)
    sys.stdout.flush()
    try:
        import termios
        old = termios.tcgetattr(0)
        new = old[:]
        new[3] &= ~termios.ECHO
        termios.tcsetattr(0, termios.TCSANOW, new)
        try:
            line = read_line(None)
        finally:
            termios.tcsetattr(0, termios.TCSANOW, old)
        sys.stdout.write("\n")
        return line or ""
    except Exception:
        return prompt_line("")

def clear():
    sys.stdout.write("\033[2J\033[H")
    sys.stdout.flush()

def sha(p):
    return hashlib.sha256(p.encode("utf-8")).hexdigest()

def load_data(username):
    if os.path.exists(DATA_FILE):
        try:
            with open(DATA_FILE) as f:
                data = json.load(f)
            if username in data:
                return data[username]
        except Exception:
            pass
    return {"timer": {"h": 0, "m": 5, "s": 0}, "wheel": list(DEFAULT_WHEEL),
            "tasks": [], "last_spin": None, "saved": "-"}

def save_data(username, state):
    data = {}
    if os.path.exists(DATA_FILE):
        try:
            with open(DATA_FILE) as f:
                data = json.load(f)
        except Exception:
            data = {}
    data[username] = state
    with open(DATA_FILE, "w") as f:
        json.dump(data, f, indent=2)

def autosave(state, user, ui):
    state["saved"] = time.strftime("%H:%M:%S")
    save_data(user, state)
    ui["msg"] = "Saved at " + state["saved"]

def fmt(sec):
    sec = max(0, int(round(sec)))
    return "%02d:%02d:%02d" % (sec // 3600, (sec % 3600) // 60, sec % 60)

def timer_total(state):
    t = state["timer"]
    return t["h"] * 3600 + t["m"] * 60 + t["s"]

def timer_remaining(t):
    if t["end"] is not None:
        return t["end"] - time.time()
    return t["remaining"]

def draw(user, state, t, ui):
    L = []
    L.append("=" * 48)
    L.append("  MY HUB   user: %s" % user)
    L.append("  last saved: %s   (data file: %s)" % (state["saved"], os.path.basename(DATA_FILE)))
    L.append("=" * 48)
    L.append("[TIMER]  %s   (%s)   set: %s" % (fmt(timer_remaining(t)), t["status"], fmt(timer_total(state))))
    L.append("")
    L.append("[WHEEL]  %d segments   last result: %s" % (len(state["wheel"]), state["last_spin"] or "-"))
    for i, s in enumerate(state["wheel"], 1):
        L.append("   %d) %s" % (i, s))
    L.append("")
    done = sum(1 for x in state["tasks"] if x["done"])
    L.append("[TASKS]  %d of %d done" % (done, len(state["tasks"])))
    for i, task in enumerate(state["tasks"], 1):
        L.append("   [%s] %d) %s" % ("x" if task["done"] else " ", i, task["label"]))
    L.append("")
    L.append("-" * 48)
    L.append("time H M S | start | pause | reset | spin")
    L.append("seg add LABEL | seg del N | task add TEXT")
    L.append("task done N | task del N | save | quit")
    if ui["msg"]:
        L.append(">> " + ui["msg"])
        ui["msg"] = ""
    L.append("> ")
    sys.stdout.write("\033[2J\033[H" + "\n".join(L))
    sys.stdout.flush()

def spin(state, ui):
    segs = state["wheel"]
    if not segs:
        ui["msg"] = "Add at least one segment first (seg add LABEL)."
        return
    sys.stdout.write("\033[2J\033[HSPINNING...\n")
    sys.stdout.flush()
    delay = 0.03
    steps = random.randint(15, 22)
    for _ in range(steps):
        idx = random.randrange(len(segs))
        lines = ["  WHEEL"]
        for i, s in enumerate(segs, 1):
            mark = "->" if i - 1 == idx else "  "
            lines.append("  %s %d) %s" % (mark, i, s))
        sys.stdout.write("\033[2J\033[H" + "\n".join(lines) + "\n")
        sys.stdout.flush()
        time.sleep(delay)
        delay *= 1.18
    result = random.choice(segs)
    state["last_spin"] = result
    lines = ["  WHEEL", ""]
    for i, s in enumerate(segs, 1):
        mark = "->" if s == result else "  "
        lines.append("  %s %d) %s" % (mark, i, s))
    lines.append("")
    lines.append("  RESULT: %s" % result)
    sys.stdout.write("\033[2J\033[H" + "\n".join(lines) + "\n")
    sys.stdout.flush()
    time.sleep(1.2)
    ui["msg"] = "Wheel landed on: " + result

def handle(cmd, state, t, user, ui):
    try:
        parts = shlex.split(cmd)
    except ValueError:
        ui["msg"] = "Bad quoting."
        return
    if not parts:
        return
    c = parts[0].lower()
    if c in ("help", "?"):
        return
    elif c == "time" and len(parts) == 4:
        try:
            h, m, s = int(parts[1]), int(parts[2]), int(parts[3])
            if not (0 <= h <= 99 and 0 <= m <= 59 and 0 <= s <= 59):
                raise ValueError
            state["timer"] = {"h": h, "m": m, "s": s}
            t["remaining"] = timer_total(state)
            t["end"] = None
            t["status"] = "stopped"
            autosave(state, user, ui)
        except ValueError:
            ui["msg"] = "Usage: time H M S  (H 0-99, M/S 0-59)"
    elif c == "start":
        if t["end"] is None:
            if t["remaining"] <= 0:
                t["remaining"] = timer_total(state)
            if t["remaining"] <= 0:
                t["status"] = "set a time first (time H M S)"
            else:
                t["end"] = time.time() + t["remaining"]
                t["status"] = "running"
    elif c == "pause":
        if t["end"] is not None:
            t["remaining"] = max(0.0, t["end"] - time.time())
            t["end"] = None
            t["status"] = "paused"
    elif c == "resume":
        if t["end"] is None and t["remaining"] > 0:
            t["end"] = time.time() + t["remaining"]
            t["status"] = "running"
    elif c == "reset":
        t["remaining"] = timer_total(state)
        t["end"] = None
        t["status"] = "stopped"
    elif c == "spin":
        spin(state, ui)
        autosave(state, user, ui)
    elif c == "seg" and len(parts) >= 2:
        sub = parts[1].lower()
        if sub == "add":
            label = " ".join(parts[2:]).strip()
            if label:
                if len(state["wheel"]) >= 24:
                    ui["msg"] = "Max 24 segments."
                else:
                    state["wheel"].append(label[:24])
                    autosave(state, user, ui)
        elif sub == "del" and len(parts) == 3:
            try:
                i = int(parts[2])
                if 1 <= i <= len(state["wheel"]):
                    state["wheel"].pop(i - 1)
                    autosave(state, user, ui)
            except ValueError:
                ui["msg"] = "Usage: seg del N"
    elif c == "task" and len(parts) >= 2:
        sub = parts[1].lower()
        if sub == "add":
            label = " ".join(parts[2:]).strip()
            if label:
                state["tasks"].append({"label": label[:120], "done": False})
                autosave(state, user, ui)
        elif sub in ("done", "del") and len(parts) == 3:
            try:
                i = int(parts[2])
                if 1 <= i <= len(state["tasks"]):
                    if sub == "done":
                        state["tasks"][i - 1]["done"] = not state["tasks"][i - 1]["done"]
                    else:
                        state["tasks"].pop(i - 1)
                    autosave(state, user, ui)
            except ValueError:
                ui["msg"] = "Usage: task %s N" % sub
    elif c == "save":
        autosave(state, user, ui)
    else:
        ui["msg"] = "Unknown command - see the list at the bottom."

def login():
    for _ in range(3):
        u = prompt_line("Username: ").strip()
        p = read_secret("Password: ")
        if u == CONFIG["username"] and sha(p) == sha(CONFIG["password"]):
            return u
        print("Wrong username or password.")
    return None

def main():
    user = login()
    if not user:
        print("Bye.")
        return
    state = load_data(user)
    t = {"remaining": float(timer_total(state)), "end": None, "status": "stopped"}
    ui = {"msg": "Logged in."}
    while True:
        draw(user, state, t, ui)
        cmd = read_line(1.0)
        if cmd is None:
            if t["end"] is not None and time.time() >= t["end"]:
                t["end"] = None
                t["remaining"] = 0.0
                t["status"] = "TIME'S UP!"
                sys.stdout.write("\a")
                sys.stdout.flush()
            continue
        if cmd in ("quit", "exit", "q"):
            break
        handle(cmd, state, t, user, ui)
    save_data(user, state)
    clear()
    print("Saved. Bye!")

if __name__ == "__main__":
    main()
