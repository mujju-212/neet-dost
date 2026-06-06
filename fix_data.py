"""
NEET Dost — Data Fix Script
=============================
Fixes ALL audit issues:
1. Biology chapter name standardization (19 merges → "&" format)
2. Chemistry misclassified questions (17 fixes)
3. Wrong Subject tag (1 fix)
4. Minor topic name standardization
"""

import json
import os
import copy

BASE_DIR = r"d:\AVTIVE PROJ\neet dost\datasets"

# ============================================================
# FIX 1: Biology Chapter Name Standardization
# Rule: Standardize to "&" format (shorter) and merge duplicates
# ============================================================
BIO_CHAPTER_RENAMES = {
    # "&" vs "and" standardization → keep "&"
    "Body Fluids and Circulation": "Body Fluids & Circulation",
    "Breathing and Exchange of Gases": "Breathing & Exchange of Gases",
    "Cell Cycle and Cell Division": "Cell Cycle & Cell Division",
    "Digestion and Absorption": "Digestion & Absorption",
    "Human Health and Disease": "Human Health & Disease",
    "Locomotion and Movement": "Locomotion & Movement",
    "Neural Control and Coordination": "Neural Control & Coordination",
    "Plant Growth and Development": "Plant Growth & Development",
    "Biodiversity and Conservation": "Biodiversity & Conservation",
    "Excretory Products and their Elimination": "Excretory Products & Elimination",
    "Organisms and Populations": "Organisms & Populations",
    "Principles of Inheritance and Variation": "Principles of Inheritance & Variation",
    
    # Merge shortened/variant names into full NCERT names
    "Chemical Coordination": "Chemical Coordination & Integration",
    "Photosynthesis": "Photosynthesis in Higher Plants",
    "Sexual Reproduction in Plants": "Sexual Reproduction in Flowering Plants",
    "Principles of Inheritance": "Principles of Inheritance & Variation",
    
    # Merge Botany/Zoology suffixed duplicates into single chapter
    "Biodiversity Conservation (Zoology)": "Biodiversity & Conservation",
    "Organisms & Populations (Botany)": "Organisms & Populations",
    "Organisms & Populations (Zoology)": "Organisms & Populations",
    "Evolution (Zoology)": "Evolution",
    
    # Merge Biotechnology variants
    "Biotechnology Principles": "Biotechnology — Principles & Processes",
    "Biotechnology — Principles and Processes": "Biotechnology — Principles & Processes",
    "Biotechnology Applications": "Biotechnology & its Applications",
    "Biotechnology Applications (Zoo)": "Biotechnology & its Applications",
    "Biotechnology and its Applications": "Biotechnology & its Applications",
    
    # Merge Food Production variants
    "Food Production": "Strategies for Enhancement in Food Production",
    "Animal Husbandry": "Strategies for Enhancement in Food Production",
}

# ============================================================
# FIX 2: Chemistry Misclassified Questions
# ============================================================
CHEM_CHAPTER_FIXES = {
    # Polymer questions: Biomolecules → Polymers
    "Q_2014_CHE_035": {"Chapter_Name": "Polymers", "Chapter_Category": "Organic Chemistry"},
    "Q_2014_CHE_036": {"Chapter_Name": "Polymers", "Chapter_Category": "Organic Chemistry"},
    "Q_2015_CHE_008": {"Chapter_Name": "Polymers", "Chapter_Category": "Organic Chemistry"},
    "Q_2016_CHE_033": {"Chapter_Name": "Polymers", "Chapter_Category": "Organic Chemistry"},
    "Q_2018_CHE_009": {"Chapter_Name": "Polymers", "Chapter_Category": "Organic Chemistry"},
    "Q_2019_CHE_026": {"Chapter_Name": "Polymers", "Chapter_Category": "Organic Chemistry"},
    "Q_2020_CHE_023": {"Chapter_Name": "Polymers", "Chapter_Category": "Organic Chemistry"},
    "Q_2021_CHE_024": {"Chapter_Name": "Polymers", "Chapter_Category": "Organic Chemistry"},
    "Q_2022_CHE_002": {"Chapter_Name": "Polymers", "Chapter_Category": "Organic Chemistry"},
    "Q_2023_CHE_021": {"Chapter_Name": "Polymers", "Chapter_Category": "Organic Chemistry"},
    
    # Drug/Everyday Life questions: Biomolecules → Chemistry in Everyday Life
    "Q_2017_CHE_004": {"Chapter_Name": "Chemistry in Everyday Life", "Chapter_Category": "Organic Chemistry"},
    "Q_2019_CHE_011": {"Chapter_Name": "Chemistry in Everyday Life", "Chapter_Category": "Organic Chemistry"},
    "Q_2021_CHE_019": {"Chapter_Name": "Chemistry in Everyday Life", "Chapter_Category": "Organic Chemistry"},
    "Q_2022_CHE_010": {"Chapter_Name": "Chemistry in Everyday Life", "Chapter_Category": "Organic Chemistry"},
    "Q_2023_CHE_023": {"Chapter_Name": "Chemistry in Everyday Life", "Chapter_Category": "Organic Chemistry"},
    
    # Surface Chemistry questions: Chemical Kinetics → Surface Chemistry
    "Q_2016_CHE_003": {"Chapter_Name": "Surface Chemistry", "Chapter_Category": "Physical Chemistry"},
    "Q_2023_CHE_005": {"Chapter_Name": "Surface Chemistry", "Chapter_Category": "Physical Chemistry"},
}

# ============================================================
# FIX 3: Minor Topic Name Standardization (Physics + Chemistry)
# ============================================================
TOPIC_RENAMES = {
    # Physics
    "de Broglie Wavelength": "de Broglie",
    "Equipartition": "Equipartition of Energy",
    "Variation of g with Height": "Variation of g",
    "g variation": "Variation of g",
    "Spring-Mass": "Spring-Mass System",
    "Wheatstone Bridge / Metre Bridge": "Wheatstone Bridge",
    "First Law of Thermodynamics": "First Law",  # Physics Thermodynamics
    # Chemistry
    "Le Chatelier's": "Le Chatelier's Principle",
    "Crystal Field Splitting": "CFT",
    "Kc, Kp": "Kc",  # Merge into Kc since they're related
}

# ============================================================
# EXECUTE FIXES
# ============================================================
def fix_file(filepath):
    """Apply all fixes to a single JSON file."""
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)
    
    changes = []
    
    for q in data:
        qid = q.get("Question_ID", "")
        subject = q.get("Subject", "")
        
        # FIX 1: Biology chapter name standardization
        if subject == "Biology":
            old_chapter = q.get("Chapter_Name", "")
            if old_chapter in BIO_CHAPTER_RENAMES:
                new_chapter = BIO_CHAPTER_RENAMES[old_chapter]
                q["Chapter_Name"] = new_chapter
                changes.append(f"  CHAPTER: {qid} '{old_chapter}' -> '{new_chapter}'")
        
        # FIX 2: Chemistry misclassified questions
        if qid in CHEM_CHAPTER_FIXES:
            fixes = CHEM_CHAPTER_FIXES[qid]
            old_chapter = q.get("Chapter_Name", "")
            for key, value in fixes.items():
                q[key] = value
            changes.append(f"  MISCLASS: {qid} '{old_chapter}' -> '{fixes.get('Chapter_Name', '')}'")
        
        # FIX 3: Wrong Subject tag (Chemistry 2018 question tagged as "Physical Chemistry")
        if subject == "Physical Chemistry":
            q["Subject"] = "Chemistry"
            changes.append(f"  SUBJECT: {qid} 'Physical Chemistry' -> 'Chemistry'")
        
        # FIX 4: Topic name standardization
        old_topic = q.get("Topic_Name", "")
        if old_topic in TOPIC_RENAMES:
            new_topic = TOPIC_RENAMES[old_topic]
            # Only apply Physics topic renames to Physics, Chemistry to Chemistry
            if subject in ["Physics", "Chemistry", "Biology"]:
                q["Topic_Name"] = new_topic
                changes.append(f"  TOPIC: {qid} '{old_topic}' -> '{new_topic}'")
    
    if changes:
        # Write back
        with open(filepath, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
    
    return changes

# ============================================================
# MAIN
# ============================================================
total_changes = 0
all_changes = []

for subj_dir in ["chem", "phys", "biology"]:
    dir_path = os.path.join(BASE_DIR, subj_dir)
    files = sorted(f for f in os.listdir(dir_path) if f.endswith(".json"))
    
    print(f"\n--- Processing {subj_dir} ---")
    for fname in files:
        filepath = os.path.join(dir_path, fname)
        try:
            changes = fix_file(filepath)
            if changes:
                print(f"  {fname}: {len(changes)} fixes applied")
                for c in changes:
                    print(c)
                total_changes += len(changes)
                all_changes.extend(changes)
            else:
                print(f"  {fname}: no changes needed")
        except Exception as e:
            print(f"  {fname}: ERROR - {e}")

print(f"\n{'='*60}")
print(f"TOTAL FIXES APPLIED: {total_changes}")
print(f"{'='*60}")

# ============================================================
# VERIFY: Re-count unique chapter names after fixes
# ============================================================
print(f"\n--- VERIFICATION: Chapter counts after fixes ---")
for subj_dir, subj_name in [("chem", "Chemistry"), ("phys", "Physics"), ("biology", "Biology")]:
    dir_path = os.path.join(BASE_DIR, subj_dir)
    files = sorted(f for f in os.listdir(dir_path) if f.endswith(".json"))
    chapters = set()
    total_qs = 0
    for fname in files:
        filepath = os.path.join(dir_path, fname)
        try:
            with open(filepath, "r", encoding="utf-8") as f:
                data = json.load(f)
            total_qs += len(data)
            for q in data:
                chapters.add(q.get("Chapter_Name", ""))
        except:
            pass
    print(f"  {subj_name}: {len(chapters)} unique chapters, {total_qs} total questions")
    for ch in sorted(chapters):
        count = 0
        for fname in files:
            filepath = os.path.join(dir_path, fname)
            try:
                with open(filepath, "r", encoding="utf-8") as f:
                    data = json.load(f)
                count += sum(1 for q in data if q.get("Chapter_Name") == ch)
            except:
                pass
        print(f"    '{ch}' -> {count} Qs")
