"""Activity-driven poses. Monotonic intervals, with wall time used only to join a live turn."""

import random
import time

# Each cue drives the same continuous character rig in motion.js.
SPRITES = (
    "stand",
    "stretch",
    "tea",
    "book",
    "yawn",
    "rub",
    "nap",
    "curl",
    "open",
    "ready",
    "type",
    "neck",
    "tired",
    "dizzy",
    "flop",
    "relief",
)
SEQUENCES = {
    "waiting": ("stand",),
    "rest": ("tea", "book", "stretch"),
    "sleepy": ("yawn", "rub", "nap", "curl"),
    "confident": ("ready", "type"),
    "fatigued": ("tired", "neck"),
    "spent": ("flop", "dizzy"),
}
INTRO = {"rest": "stretch", "sleepy": "yawn", "confident": "open", "fatigued": "neck", "spent": "dizzy"}
DURATION = {
    "tea": (22, 36),
    "book": (36, 60),
    "stretch": (4, 8),
    "yawn": (3, 6),
    "rub": (6, 10),
    "nap": (25, 48),
    "curl": (36, 66),
    "ready": (4, 8),
    "type": (16, 31),
    "neck": (3, 6),
    "tired": (23, 45),
    "dizzy": (3, 5),
    "flop": (25, 50),
}


def stage(working, elapsed):
    if working:
        return "spent" if elapsed >= 3600 else "fatigued" if elapsed >= 1800 else "confident"
    return "sleepy" if elapsed >= 600 else "rest" if elapsed >= 120 else "waiting"


class Mood:
    def __init__(self, now=None, rng=None):
        self.since = time.monotonic() if now is None else now
        self.working = False
        self.phase = "waiting"
        self.pose = "stand"
        self.rng = rng or random.Random()
        self.due = float("inf")
        self.bag = []
        self.intro = False

    def sample(self, now, working=None, age=0):
        """None = transient read error. A second parallel task does not restart the timer."""
        if working is not None and self.working != working:
            self.working = working
            self.since = now - (max(0, age) if working else 0)
        next_phase = stage(self.working, now - self.since)
        if next_phase != self.phase:
            self.phase = next_phase
            self.bag = []
            self.pose = INTRO.get(next_phase, "relief")
            self.due = (
                now
                + {
                    "stretch": 3.55,
                    "yawn": 3.52,
                    "relief": 1.86,
                    "neck": 2.6,
                    "dizzy": 2.28,
                    "open": 1.55,
                }[self.pose]
            )
            self.intro = True
        elif now >= self.due:
            pool = SEQUENCES[self.phase]
            if not self.bag:
                self.bag = list(pool)
                self.rng.shuffle(self.bag)
                if self.phase == "confident" and self.intro:
                    self.bag = ["type", "ready"]
                if len(pool) > 1 and self.bag[-1] == self.pose:
                    self.bag.reverse()
            self.pose = self.bag.pop()
            self.intro = False
            self.due = (
                now + self.rng.uniform(*DURATION[self.pose]) if self.pose != "stand" else float("inf")
            )
        return self.pose
