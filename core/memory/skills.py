"""Procedural memory: load skill files from skills/*.md (always injected into context)."""
import os, glob

SKILLS_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "skills")


def load_skills(dir_path=SKILLS_DIR):
    skills = []
    for p in sorted(glob.glob(os.path.join(dir_path, "*.md"))):
        skills.append({"name": os.path.basename(p)[:-3], "content": open(p).read().strip()})
    return skills
