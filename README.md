# Email Marketing Knowledge Base - Phase 1

Automated system to collect, structure, and organize email marketing best practices from web sources into a searchable knowledge base.

## 🎯 Project Goal

Extract email marketing examples and tips from 15+ URLs and create structured JSON knowledge base files for:
- Email templates (onboarding, reactivation, retention, upsell, announcements)
- Marketing tips and best practices
- Key tactics and strategies

## 📁 Project Structure

```
email-marketing-kb/
├── schemas/                          # JSON Schema definitions
│   └── structured_content.schema.json
├── scripts/                          # Automation scripts
│   ├── fetch-and-convert.js         # Agent 1.1: HTML → Markdown
│   ├── create-structured-json.js    # Agent 1.2: Markdown → JSON
│   ├── validate-schema.js           # Agent 1.2: Schema validation
│   ├── group-by-category.js         # Script 1.3: Category grouping
│   └── check-completeness.js        # Quality checker
├── raw_markdown/                     # Intermediate: Markdown files
├── structured_json/                  # Intermediate: Individual JSONs
├── knowledge_base/                   # Final output: Grouped by category
└── test_url.txt                      # Input: URLs to process
```

## 🚀 Quick Start

### Installation

```bash
npm install
```

### Full Pipeline Execution

```bash
# Run entire pipeline with test URL
npm run pipeline

# Or run steps individually:
npm run fetch      # Step 1: Fetch HTML and convert to Markdown
npm run extract    # Step 2: Extract structured JSON from Markdown
npm run validate   # Step 3: Validate against schema
npm run group      # Step 4: Group by category into knowledge base
npm run check      # Step 5: Check completeness and quality
```

## 📝 Step-by-Step Usage

### Step 1: Add URLs

Edit `test_url.txt` and add URLs (one per line):

```
https://www.reallygoodemails.com/categories/onboarding
https://www.reallygoodemails.com/categories/retention
```

### Step 2: Fetch and Convert to Markdown

```bash
node scripts/fetch-and-convert.js test_url.txt
```

**Output:** `raw_markdown/article_001.md`, `article_002.md`, etc.

### Step 3: Extract Structured Data

```bash
# Process all markdown files
node scripts/create-structured-json.js

# Or process a specific file
node scripts/create-structured-json.js raw_markdown/article_001.md
```

**Output:** `structured_json/article_001.json`, `article_002.json`, etc.

### Step 4: Validate Schema

```bash
# Validate all JSON files
node scripts/validate-schema.js

# Or validate a specific file
node scripts/validate-schema.js structured_json/article_001.json
```

### Step 5: Group by Category

```bash
node scripts/group-by-category.js
```

**Output:**
- `knowledge_base/onboarding_emails.json`
- `knowledge_base/reactivation_emails.json`
- `knowledge_base/retention_emails.json`
- `knowledge_base/general_tips.json`
- etc.

### Step 6: Check Completeness

```bash
node scripts/check-completeness.js
```

## 📊 Output Format

### Structured JSON (`structured_json/`)

Each file contains:

```json
{
  "source_url": "https://example.com/article",
  "scraped_at": "2025-11-11T10:30:00Z",
  "items": [
    {
      "type": "email_template",
      "category": "onboarding",
      "metadata": {
        "company": "Slack",
        "industry": "B2B SaaS"
      },
      "email": {
        "subject_line": "Welcome to Slack",
        "body_markdown": "# Welcome...",
      },
      "key_tactics": [
        "Single clear CTA",
        "3-step onboarding checklist"
      ]
    },
    {
      "type": "tip",
      "category": "subject_lines",
      "tip_title": "Personalization increases open rates",
      "tip_content": "Subject lines with names see 26% higher opens...",
      "examples": ["❌ Welcome", "✅ Sarah, welcome"],
      "applicability": ["onboarding", "all"]
    }
  ]
}
```

### Knowledge Base (`knowledge_base/`)

Grouped by email category:

```json
{
  "category": "onboarding",
  "description": "Onboarding emails for new user activation",
  "stats": {
    "total_templates": 5,
    "total_sources": 1,
    "last_updated": "2025-11-11T10:30:00Z"
  },
  "templates": [...],
  "related_tips": [...]
}
```

## 🎓 Key Features

### Self-Correcting Pipeline
- Validator provides detailed error messages
- Scripts can be refined based on validation results
- Quality checks at every stage

### Conservative Extraction
- Only extracts information clearly present in source
- No hallucination or guessing
- Prefers quality over quantity

### Duplicate Detection
- Removes duplicate emails (same company + subject)
- Removes duplicate tips (same title)
- Tracks source files for all items

### Extensibility
- Easy to add more URLs to `test_url.txt`
- Scripts handle multiple files automatically
- New categories created automatically

## ✅ Success Criteria (Phase 1)

- [ ] Extract 5+ email templates or tips from 1 URL
- [ ] Generate 3+ category files
- [ ] All templates have subject_line and key_tactics
- [ ] Extract 5+ actionable tips
- [ ] No schema validation errors
- [ ] No hallucinations (only source data)

## 🔧 Troubleshooting

### Issue: No items extracted

**Solution:** Check raw Markdown file to ensure content was fetched properly. Adjust `fetch-and-convert.js` content selectors if needed.

### Issue: Schema validation fails

**Solution:** Run validator with specific file to see detailed errors:
```bash
node scripts/validate-schema.js structured_json/article_001.json
```

Review and fix `create-structured-json.js` extraction logic.

### Issue: Categories don't match content

**Solution:** Review `classifyCategory()` function in `create-structured-json.js` and adjust keyword patterns.

### Issue: Too many warnings in completeness check

**Solution:** Review extraction logic to improve:
- Tactic length and quality
- Company name detection
- Email body extraction

## 📈 Next Steps (Phase 2)

1. Expand to 10-15 URLs
2. Improve extraction accuracy
3. Add metadata enrichment (industry, company stage)
4. Build campaign playbook generator
5. Create user input interface

## 🤝 Contributing

This is a Phase 1 prototype. Feedback and improvements welcome!

## 📄 License

MIT
