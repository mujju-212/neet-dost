"""
NEET Dost — Comprehensive Data Audit Script
=============================================
Audits all JSON dataset files for:
1. File loading & schema consistency
2. Chapter name consistency across years
3. Topic name consistency across years  
4. Misclassified questions detection
5. Biology Botany/Zoology split check
6. Missing/empty fields
7. Difficulty distribution
8. Question count per file
"""

import json
import os
import sys
from collections import defaultdict, Counter

# ============================================================
# CONFIG
# ============================================================
BASE_DIR = r"d:\AVTIVE PROJ\neet dost\datasets"
SUBJECTS = {
    "chem": {"prefix": "c", "dir": "chem", "name": "Chemistry"},
    "phys": {"prefix": "p", "dir": "phys", "name": "Physics"},
    "bio":  {"prefix": "b", "dir": "biology", "name": "Biology"},
}

REPORT = []

def log(msg, level="INFO"):
    prefix = {"INFO": "ℹ️", "WARN": "⚠️", "ERROR": "❌", "OK": "✅", "SECTION": "\n" + "="*70 + "\n🔍"}.get(level, "")
    line = f"{prefix} {msg}"
    REPORT.append(line)
    print(line)

# ============================================================
# STEP 1: LOAD ALL FILES
# ============================================================
log("STEP 1 — LOADING ALL JSON FILES", "SECTION")

all_data = {}  # key: (subject, year) -> list of questions
all_questions = []  # flat list of all questions
file_issues = []

for subj_key, subj_info in SUBJECTS.items():
    subj_dir = os.path.join(BASE_DIR, subj_info["dir"])
    files = sorted(os.listdir(subj_dir))
    log(f"\n--- {subj_info['name']} ({subj_dir}) ---")
    
    for f in files:
        if not f.endswith(".json"):
            continue
        filepath = os.path.join(subj_dir, f)
        try:
            with open(filepath, "r", encoding="utf-8") as fh:
                data = json.load(fh)
            
            # Extract year from filename
            year_str = ''.join(filter(str.isdigit, f))
            year = int(year_str) if year_str else None
            
            # Check naming convention
            expected_prefix = subj_info["prefix"]
            if not f.startswith(expected_prefix):
                log(f"  {f} — NAMING ISSUE: Expected prefix '{expected_prefix}', got '{f}'", "WARN")
                file_issues.append(f)
            
            key = (subj_info["name"], year)
            all_data[key] = data
            
            # Add subject metadata to each question for tracking
            for q in data:
                q["_source_file"] = f
                q["_subject_key"] = subj_key
            
            all_questions.extend(data)
            log(f"  {f} — {len(data)} questions loaded", "OK")
            
        except Exception as e:
            log(f"  {f} — FAILED TO LOAD: {e}", "ERROR")

log(f"\nTotal questions loaded: {len(all_questions)}")

# ============================================================
# STEP 2: SCHEMA CONSISTENCY CHECK
# ============================================================
log("STEP 2 — SCHEMA CONSISTENCY CHECK", "SECTION")

# Collect all field names across all questions
all_fields = defaultdict(int)
for q in all_questions:
    for key in q:
        if not key.startswith("_"):
            all_fields[key] += 1

total_q = len(all_questions)
log(f"\nFields found across {total_q} questions:")
for field, count in sorted(all_fields.items(), key=lambda x: -x[1]):
    pct = count / total_q * 100
    status = "OK" if count == total_q else "WARN"
    log(f"  {field}: {count}/{total_q} ({pct:.1f}%)", status)

# Check for required fields
REQUIRED_FIELDS = [
    "Question_ID", "Year", "Subject", "Sub_Subject", "Class",
    "Question_Text", "Option_A", "Option_B", "Option_C", "Option_D",
    "Correct_Answer", "Chapter_Number", "Chapter_Name", "Chapter_Category",
    "Topic_Name", "Difficulty_Level", "Difficulty_Score", "Question_Type",
    "Cognitive_Level"
]

missing_required = []
for field in REQUIRED_FIELDS:
    if all_fields.get(field, 0) < total_q:
        missing_count = total_q - all_fields.get(field, 0)
        missing_required.append((field, missing_count))
        log(f"  REQUIRED FIELD '{field}' missing in {missing_count} questions!", "ERROR")

if not missing_required:
    log("  All required fields present in all questions!", "OK")

# ============================================================
# STEP 3: CHAPTER NAME CONSISTENCY
# ============================================================
log("STEP 3 — CHAPTER NAME CONSISTENCY ACROSS YEARS", "SECTION")

# Group chapter names by subject
chapter_names_by_subject = defaultdict(lambda: defaultdict(set))  # subject -> chapter_name -> set of years
chapter_names_by_year = defaultdict(lambda: defaultdict(set))  # subject -> year -> set of chapter_names

for q in all_questions:
    subj = q.get("Subject", "Unknown")
    year = q.get("Year", "Unknown")
    chapter = q.get("Chapter_Name", "Unknown")
    chapter_names_by_subject[subj][chapter].add(year)
    chapter_names_by_year[subj][year].add(chapter)

for subj in sorted(chapter_names_by_subject.keys()):
    log(f"\n--- {subj} — All Chapter Names Found ---")
    chapters = sorted(chapter_names_by_subject[subj].keys())
    for ch in chapters:
        years = sorted(chapter_names_by_subject[subj][ch])
        year_range = f"{min(years)}-{max(years)}" if len(years) > 1 else str(years[0])
        log(f"  '{ch}' → appeared in {len(years)} years ({year_range})")

# Find potential duplicates / similar names
log("\n--- Checking for Similar/Duplicate Chapter Names ---")
for subj in sorted(chapter_names_by_subject.keys()):
    chapters = list(chapter_names_by_subject[subj].keys())
    for i in range(len(chapters)):
        for j in range(i+1, len(chapters)):
            c1 = chapters[i].lower().strip()
            c2 = chapters[j].lower().strip()
            # Check if one contains the other or they're very similar
            if c1 in c2 or c2 in c1:
                log(f"  {subj}: POSSIBLE DUPLICATE → '{chapters[i]}' vs '{chapters[j]}'", "WARN")
            # Check if they differ only by minor words
            words1 = set(c1.replace("&", "and").replace("-", " ").split())
            words2 = set(c2.replace("&", "and").replace("-", " ").split())
            overlap = len(words1 & words2)
            total = max(len(words1), len(words2))
            if total > 0 and overlap / total > 0.6 and chapters[i] != chapters[j]:
                if (c1 not in c2 and c2 not in c1):  # Already caught above
                    log(f"  {subj}: SIMILAR NAMES → '{chapters[i]}' vs '{chapters[j]}' (word overlap {overlap}/{total})", "WARN")

# ============================================================
# STEP 4: TOPIC NAME CONSISTENCY
# ============================================================
log("STEP 4 — TOPIC NAME CONSISTENCY", "SECTION")

# Group topics by chapter
topics_by_chapter = defaultdict(lambda: defaultdict(set))  # (subject, chapter) -> topic -> set of years

for q in all_questions:
    subj = q.get("Subject", "Unknown")
    chapter = q.get("Chapter_Name", "Unknown")
    topic = q.get("Topic_Name", "Unknown")
    year = q.get("Year", "Unknown")
    topics_by_chapter[(subj, chapter)][topic].add(year)

for (subj, chapter) in sorted(topics_by_chapter.keys()):
    topics = topics_by_chapter[(subj, chapter)]
    if len(topics) > 0:
        log(f"\n  {subj} → {chapter} → {len(topics)} unique topics")
        for topic in sorted(topics.keys()):
            years = sorted(topics[topic])
            log(f"    '{topic}' → {len(years)} years")

# ============================================================
# STEP 5: MISCLASSIFICATION DETECTION
# ============================================================
log("STEP 5 — POTENTIAL MISCLASSIFICATION DETECTION", "SECTION")

# Define known chapter-topic mappings that should be correct
KNOWN_MISCLASS_PATTERNS = {
    "Chemistry": {
        # Keywords that suggest wrong chapter assignment
        "Polymers": {
            "keywords": ["polymer", "neoprene", "chloroprene", "nylon", "bakelite", "teflon", "polyester", "polythene", "rubber"],
            "wrong_chapters": ["Biomolecules", "Basic Organic Chemistry"]
        },
        "Chemistry in Everyday Life": {
            "keywords": ["drug", "tranquilizer", "barbiturate", "analgesic", "antipyretic", "antiseptic", "antibiotic", "veronal", "aspirin", "paracetamol"],
            "wrong_chapters": ["Biomolecules"]
        },
        "Surface Chemistry": {
            "keywords": ["heterogeneous catalysis", "homogeneous catalysis", "adsorption", "colloid", "emulsion", "catalysis", "enzyme catalysis"],
            "wrong_chapters": ["Chemical Kinetics"]
        }
    }
}

misclassified = []
for q in all_questions:
    subj = q.get("Subject", "")
    chapter = q.get("Chapter_Name", "")
    text = (q.get("Question_Text", "") + " " + q.get("Sub_Topic", "")).lower()
    qid = q.get("Question_ID", "")
    
    if subj in KNOWN_MISCLASS_PATTERNS:
        for correct_chapter, rules in KNOWN_MISCLASS_PATTERNS[subj].items():
            for keyword in rules["keywords"]:
                if keyword in text and chapter in rules["wrong_chapters"]:
                    misclassified.append({
                        "qid": qid,
                        "year": q.get("Year"),
                        "current_chapter": chapter,
                        "suggested_chapter": correct_chapter,
                        "keyword_found": keyword,
                        "sub_topic": q.get("Sub_Topic", ""),
                        "topic": q.get("Topic_Name", "")
                    })
                    break

if misclassified:
    log(f"\nFound {len(misclassified)} potentially misclassified questions:")
    for m in misclassified:
        log(f"  {m['qid']} (Year {m['year']}): Currently '{m['current_chapter']}' → Should be '{m['suggested_chapter']}' (keyword: '{m['keyword_found']}', Sub-topic: '{m['sub_topic']}')", "WARN")
else:
    log("  No obvious misclassifications detected", "OK")

# ============================================================
# STEP 6: BIOLOGY BOTANY/ZOOLOGY SPLIT CHECK
# ============================================================
log("STEP 6 — BIOLOGY BOTANY/ZOOLOGY SPLIT CHECK", "SECTION")

bio_questions = [q for q in all_questions if q.get("Subject") == "Biology"]
if bio_questions:
    sub_subjects = Counter(q.get("Sub_Subject", "N/A") for q in bio_questions)
    log(f"\nBiology Sub_Subject distribution ({len(bio_questions)} total):")
    for ss, count in sub_subjects.most_common():
        log(f"  '{ss}' → {count} questions ({count/len(bio_questions)*100:.1f}%)")
    
    # Check by year
    log(f"\nBiology Sub_Subject by Year:")
    bio_by_year = defaultdict(Counter)
    for q in bio_questions:
        bio_by_year[q.get("Year", "?")][q.get("Sub_Subject", "N/A")] += 1
    for year in sorted(bio_by_year.keys()):
        parts = ", ".join(f"{ss}: {c}" for ss, c in bio_by_year[year].most_common())
        log(f"  {year} → {parts}")
else:
    log("  No biology questions found!", "ERROR")

# ============================================================
# STEP 7: QUESTION COUNT & DIFFICULTY STATS PER FILE
# ============================================================
log("STEP 7 — QUESTION COUNT & DIFFICULTY DISTRIBUTION", "SECTION")

for (subj, year) in sorted(all_data.keys()):
    data = all_data[(subj, year)]
    diff_dist = Counter(q.get("Difficulty_Level", "N/A") for q in data)
    qtype_dist = Counter(q.get("Question_Type", "N/A") for q in data)
    diff_str = ", ".join(f"{d}: {c}" for d, c in diff_dist.most_common())
    log(f"  {subj} {year}: {len(data)} Qs — Difficulty: {diff_str}")

# ============================================================
# STEP 8: EMPTY/NULL FIELD CHECK
# ============================================================
log("STEP 8 — EMPTY OR NULL FIELD CHECK", "SECTION")

empty_fields = defaultdict(list)
for q in all_questions:
    qid = q.get("Question_ID", "Unknown")
    for field in REQUIRED_FIELDS:
        val = q.get(field)
        if val is None or (isinstance(val, str) and val.strip() == ""):
            empty_fields[field].append(qid)

if empty_fields:
    for field, qids in empty_fields.items():
        log(f"  '{field}' is empty/null in {len(qids)} questions. First 5: {qids[:5]}", "WARN")
else:
    log("  No empty required fields found!", "OK")

# ============================================================
# STEP 9: YEAR CONSISTENCY CHECK
# ============================================================
log("STEP 9 — YEAR VALUE CONSISTENCY", "SECTION")

for (subj, file_year) in sorted(all_data.keys()):
    data = all_data[(subj, file_year)]
    years_in_data = set(q.get("Year") for q in data)
    if len(years_in_data) > 1 or (len(years_in_data) == 1 and file_year not in years_in_data):
        log(f"  {subj} {file_year}: Year mismatch! File year={file_year}, data years={years_in_data}", "ERROR")

# ============================================================
# STEP 10: CHAPTER NAME VARIATION SUMMARY  
# ============================================================
log("STEP 10 — CHAPTER NAME VARIATIONS PER SUBJECT (DETAILED)", "SECTION")

for subj in sorted(chapter_names_by_subject.keys()):
    log(f"\n{'='*50}")
    log(f"  {subj} — {len(chapter_names_by_subject[subj])} unique chapter names")
    log(f"{'='*50}")
    
    # Show which years each chapter appears in
    for chapter in sorted(chapter_names_by_subject[subj].keys()):
        years = sorted(chapter_names_by_subject[subj][chapter])
        # Count questions per year for this chapter
        q_count = sum(1 for q in all_questions if q.get("Subject") == subj and q.get("Chapter_Name") == chapter)
        if len(years) < 12:  # Not in all years — could be inconsistent naming
            log(f"  ⚠️  '{chapter}' → {q_count} Qs, in {len(years)}/12 years: {years}", "WARN")
        else:
            log(f"  ✅  '{chapter}' → {q_count} Qs, in ALL 12 years", "OK")

# ============================================================
# SAVE REPORT
# ============================================================
report_path = os.path.join(r"d:\AVTIVE PROJ\neet dost", "audit_report.txt")
with open(report_path, "w", encoding="utf-8") as f:
    f.write("\n".join(REPORT))
print(f"\n\n{'='*70}")
print(f"AUDIT COMPLETE — Full report saved to: {report_path}")
print(f"Total questions audited: {len(all_questions)}")
print(f"{'='*70}")
