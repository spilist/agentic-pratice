const fs = require('fs');
const path = require('path');

const INPUT_DIR = 'raw_markdown';
const OUTPUT_DIR = 'structured_json';

// Create output directory
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Get input file
const inputFile = process.argv[2];

if (!inputFile) {
  // Process all markdown files
  const files = fs.readdirSync(INPUT_DIR).filter(f => f.endsWith('.md'));
  if (files.length === 0) {
    console.error('Error: No markdown files found in raw_markdown/');
    process.exit(1);
  }
  console.log(`Processing ${files.length} markdown file(s)...\n`);
  files.forEach(file => {
    processFile(path.join(INPUT_DIR, file));
  });
} else {
  if (!fs.existsSync(inputFile)) {
    console.error(`Error: File '${inputFile}' not found`);
    process.exit(1);
  }
  processFile(inputFile);
}

function processFile(inputPath) {
  console.log(`📄 Processing: ${inputPath}`);

  const markdown = fs.readFileSync(inputPath, 'utf8');
  const items = [];

  // Extract source URL from frontmatter
  const sourceUrlMatch = markdown.match(/source_url:\s*(.+)/);
  const sourceUrl = sourceUrlMatch ? sourceUrlMatch[1].trim() : inputPath;

  // Helper functions
  function extractSubjectLine(text) {
    // Look for "Subject: ..." pattern
    const patterns = [
      /Subject:\s*(.+?)(?:\n|$)/i,
      /Subject Line:\s*(.+?)(?:\n|$)/i,
      /Email Subject:\s*(.+?)(?:\n|$)/i
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }

    return null;
  }

  function extractCompanyName(text) {
    // Look for company mentions in various formats
    const patterns = [
      /From:\s*([A-Z][a-zA-Z0-9\s&]+?)(?:\n|,|\.|$)/,
      /Company:\s*([A-Z][a-zA-Z0-9\s&]+?)(?:\n|,|\.|$)/,
      /by\s+([A-Z][a-zA-Z0-9\s&]+?)(?:\n|'s|,|\.|$)/
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        const company = match[1].trim();
        // Filter out common false positives
        if (company.length > 2 && company.length < 50) {
          return company;
        }
      }
    }

    return null;
  }

  function classifyCategory(text) {
    const lower = text.toLowerCase();

    // Category patterns
    const categoryMap = {
      onboarding: /\b(welcome|onboarding|getting started|new user|first time|signup|registration|activate|hello|hi there)\b/,
      reactivation: /\b(win-back|reactivation|come back|inactive|miss you|return|we noticed you|haven't seen|dormant)\b/,
      retention: /\b(retention|engagement|stay active|keep using|continue|regular|daily|weekly)\b/,
      upsell: /\b(upgrade|upsell|premium|pro|plus|trial ending|unlock|full access|advanced)\b/,
      announcement: /\b(announcement|update|new feature|release|launch|introducing|now available)\b/
    };

    for (const [category, pattern] of Object.entries(categoryMap)) {
      if (pattern.test(lower)) {
        return category;
      }
    }

    return 'other';
  }

  function extractKeyTactics(section) {
    const tactics = [];

    // Look for bullet points
    const bulletMatches = section.match(/^[\s]*[-*•]\s+(.+)$/gm) || [];
    bulletMatches.forEach(bullet => {
      const clean = bullet.replace(/^[\s]*[-*•]\s+/, '').trim();
      // Filter meaningful tactics (not too short, not just navigation)
      if (clean.length > 25 && !clean.match(/^(click here|learn more|read more|home|about|contact)$/i)) {
        tactics.push(clean);
      }
    });

    // Look for numbered lists
    const numberedMatches = section.match(/^\s*\d+\.\s+(.+)$/gm) || [];
    numberedMatches.forEach(item => {
      const clean = item.replace(/^\s*\d+\.\s+/, '').trim();
      if (clean.length > 25 && !clean.match(/^(click here|learn more|read more)$/i)) {
        tactics.push(clean);
      }
    });

    // Look for sections that explain "why" or "how"
    const whyHowPattern = /(?:Why|How|What makes|Key|Tactic|Strategy|Approach)[:]\s*(.+?)(?:\n\n|\n#|$)/gi;
    let match;
    while ((match = whyHowPattern.exec(section)) !== null) {
      const tactic = match[1].trim();
      if (tactic.length > 25) {
        tactics.push(tactic);
      }
    }

    // Return up to 5 most relevant tactics
    return tactics.slice(0, 5);
  }

  function extractEmailBody(section) {
    // Remove frontmatter if present
    let body = section.replace(/^---[\s\S]*?---\n*/m, '');

    // Remove subject line
    body = body.replace(/Subject.*?\n/gi, '');

    // Clean up and limit length for storage
    body = body.trim();

    // If body is very long, truncate but keep structure
    if (body.length > 2000) {
      // Try to keep first few paragraphs
      const paragraphs = body.split('\n\n');
      let truncated = '';
      for (const para of paragraphs) {
        if (truncated.length + para.length < 2000) {
          truncated += para + '\n\n';
        } else {
          break;
        }
      }
      body = truncated.trim() + '\n\n[Content truncated...]';
    }

    return body;
  }

  function extractTipInfo(section) {
    // Identify tips by looking for tip-like patterns
    const tipPatterns = [
      /(?:Tip|Best Practice|Pro Tip|Strategy|Insight)[:]\s*(.+)/i,
      /(?:Studies show|Research indicates|Data suggests)[\s\S]*?(\d+%[\s\S]*?)/i,
      /(?:Do|Don't)[:]\s*(.+)/i
    ];

    let tipTitle = null;
    let tipContent = section.substring(0, 500).trim();

    // Try to extract a clear title
    for (const pattern of tipPatterns) {
      const match = section.match(pattern);
      if (match) {
        tipTitle = match[1].trim().substring(0, 100);
        break;
      }
    }

    // If no title found, use first sentence
    if (!tipTitle) {
      const firstSentence = section.split(/[.!?]\s/)[0];
      if (firstSentence) {
        tipTitle = firstSentence.substring(0, 100);
      }
    }

    return { tipTitle, tipContent };
  }

  function classifyTipCategory(text) {
    const lower = text.toLowerCase();

    const categoryMap = {
      subject_lines: /\b(subject line|subject|headline|title|open rate)\b/,
      copywriting: /\b(copy|writing|words|tone|message|content|text)\b/,
      design: /\b(design|visual|layout|template|image|color|button)\b/,
      timing: /\b(timing|time|when|schedule|frequency|send time)\b/,
      segmentation: /\b(segment|audience|target|persona|customer type)\b/,
      testing: /\b(test|a\/b|experiment|optimize|measure|metrics)\b/
    };

    for (const [category, pattern] of Object.entries(categoryMap)) {
      if (pattern.test(lower)) {
        return category;
      }
    }

    return 'other';
  }

  function extractExamples(section) {
    const examples = [];

    // Look for before/after patterns
    const beforeAfter = section.match(/(?:❌|✗|Bad|Before)[:]\s*(.+?)(?:\n|$)/gi);
    const goodExamples = section.match(/(?:✅|✓|Good|After)[:]\s*(.+?)(?:\n|$)/gi);

    if (beforeAfter) {
      beforeAfter.forEach(ex => examples.push(ex.trim()));
    }
    if (goodExamples) {
      goodExamples.forEach(ex => examples.push(ex.trim()));
    }

    // Look for quoted examples
    const quotes = section.match(/"([^"]{20,})"/g);
    if (quotes && examples.length < 3) {
      quotes.slice(0, 3 - examples.length).forEach(q => examples.push(q));
    }

    return examples;
  }

  // Split markdown into sections (by main headings)
  const sections = markdown.split(/\n##?\s+/);

  sections.forEach((section, idx) => {
    if (section.trim().length < 100) return; // Skip too short sections

    const sectionLower = section.toLowerCase();

    // Try to extract email template
    const subjectLine = extractSubjectLine(section);
    if (subjectLine) {
      const category = classifyCategory(section);
      const keyTactics = extractKeyTactics(section);
      const companyName = extractCompanyName(section);

      // Only add if we have meaningful tactics
      if (keyTactics.length > 0) {
        const emailData = {
          type: 'email_template',
          category: category,
          email: {
            subject_line: subjectLine,
            body_markdown: extractEmailBody(section)
          },
          key_tactics: keyTactics
        };

        // Add optional metadata if found
        if (companyName) {
          emailData.metadata = {
            company: companyName
          };
        }

        items.push(emailData);
        return; // Don't process as tip if it's an email
      }
    }

    // Try to extract tips
    const isTipSection = sectionLower.match(
      /\b(tip|best practice|insight|strategy|studies show|research|do|don't|avoid|ensure|always|never)\b/
    );

    if (isTipSection && section.length > 50) {
      const { tipTitle, tipContent } = extractTipInfo(section);

      if (tipTitle && tipContent.length > 30) {
        const tipCategory = classifyTipCategory(section);
        const examples = extractExamples(section);

        const tipData = {
          type: 'tip',
          category: tipCategory,
          tip_title: tipTitle,
          tip_content: tipContent
        };

        if (examples.length > 0) {
          tipData.examples = examples;
        }

        // Infer applicability
        const applicability = [];
        if (sectionLower.match(/\b(onboarding|welcome|new user)\b/)) applicability.push('onboarding');
        if (sectionLower.match(/\b(reactivation|win-back)\b/)) applicability.push('reactivation');
        if (sectionLower.match(/\b(all|any|every|general)\b/)) applicability.push('all');

        if (applicability.length > 0) {
          tipData.applicability = applicability;
        }

        items.push(tipData);
      }
    }
  });

  // Create output
  const output = {
    source_url: sourceUrl,
    scraped_at: new Date().toISOString(),
    items: items
  };

  // Determine output path
  const outputPath = inputPath
    .replace(/^.*[/\\]/, '') // Get filename only
    .replace('.md', '.json');
  const fullOutputPath = path.join(OUTPUT_DIR, outputPath);

  // Write output
  fs.writeFileSync(fullOutputPath, JSON.stringify(output, null, 2));

  const emailCount = items.filter(i => i.type === 'email_template').length;
  const tipCount = items.filter(i => i.type === 'tip').length;

  console.log(`   ✓ Created ${fullOutputPath}`);
  console.log(`   - Total items: ${items.length}`);
  console.log(`   - Email templates: ${emailCount}`);
  console.log(`   - Tips: ${tipCount}\n`);
}
