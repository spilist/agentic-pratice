const fs = require('fs');
const path = require('path');

const INPUT_DIR = 'structured_json';
const OUTPUT_DIR = 'knowledge_base';

// Create output directory
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Check if input directory exists
if (!fs.existsSync(INPUT_DIR)) {
  console.error(`❌ Error: Directory '${INPUT_DIR}' not found`);
  console.error('   Run create-structured-json.js first to generate JSON files');
  process.exit(1);
}

// Read all JSON files
const files = fs.readdirSync(INPUT_DIR).filter(f => f.endsWith('.json'));

if (files.length === 0) {
  console.error('❌ No JSON files found in structured_json/');
  console.error('   Run create-structured-json.js first');
  process.exit(1);
}

console.log(`📂 Processing ${files.length} JSON file(s)...\n`);

// Data structures for grouping
const emailsByCategory = {};
const allTips = [];

// Process each file
files.forEach(filename => {
  try {
    const content = fs.readFileSync(path.join(INPUT_DIR, filename), 'utf8');
    const data = JSON.parse(content);

    if (!data.items || !Array.isArray(data.items)) {
      console.warn(`⚠️  ${filename}: no items array found, skipping`);
      return;
    }

    console.log(`✓ Processing ${filename} (${data.items.length} items)`);

    data.items.forEach((item) => {
      if (item.type === 'email_template') {
        const category = item.category || 'other';

        if (!emailsByCategory[category]) {
          emailsByCategory[category] = [];
        }

        // Check for duplicates (same company + subject)
        const isDuplicate = emailsByCategory[category].some(existing =>
          existing.metadata?.company === item.metadata?.company &&
          existing.email?.subject_line === item.email?.subject_line
        );

        if (!isDuplicate) {
          // Add ID and source tracking
          const id = `${category.substring(0, 3)}_${String(emailsByCategory[category].length + 1).padStart(3, '0')}`;
          emailsByCategory[category].push({
            id,
            source_file: filename,
            source_url: data.source_url,
            ...item
          });
        } else {
          console.log(`   ⓘ  Skipping duplicate: ${item.email?.subject_line}`);
        }
      } else if (item.type === 'tip') {
        // Check for duplicate tips (same title)
        const isDuplicate = allTips.some(existing =>
          existing.tip_title === item.tip_title
        );

        if (!isDuplicate) {
          const id = `tip_${String(allTips.length + 1).padStart(3, '0')}`;
          allTips.push({
            id,
            source_file: filename,
            source_url: data.source_url,
            ...item
          });
        } else {
          console.log(`   ⓘ  Skipping duplicate tip: ${item.tip_title}`);
        }
      }
    });

  } catch (error) {
    console.error(`✗ Failed to process ${filename}:`, error.message);
  }
});

console.log('\n📊 Grouping results:\n');

// Write email category files
const categoryDescriptions = {
  onboarding: 'Onboarding emails for new user activation and welcome sequences',
  reactivation: 'Reactivation and win-back emails for inactive users',
  retention: 'Retention and engagement emails to keep users active',
  upsell: 'Upsell and upgrade emails to convert users to premium',
  announcement: 'Announcement emails for new features and updates',
  other: 'Other email templates and miscellaneous campaigns'
};

Object.keys(emailsByCategory).forEach(category => {
  const templates = emailsByCategory[category];

  // Find related tips
  const relatedTips = allTips.filter(tip =>
    tip.applicability && (
      tip.applicability.includes(category) ||
      tip.applicability.includes('all')
    )
  );

  const output = {
    category: category,
    description: categoryDescriptions[category] || `${category.charAt(0).toUpperCase() + category.slice(1)} email templates and strategies`,
    stats: {
      total_templates: templates.length,
      total_sources: new Set(templates.map(t => t.source_url)).size,
      last_updated: new Date().toISOString()
    },
    templates: templates,
    related_tips: relatedTips.map(tip => ({
      id: tip.id,
      category: tip.category,
      tip_title: tip.tip_title,
      applicability: tip.applicability
    }))
  };

  const filename = `${category}_emails.json`;
  const filepath = path.join(OUTPUT_DIR, filename);
  fs.writeFileSync(filepath, JSON.stringify(output, null, 2));

  console.log(`✓ Created ${filename}`);
  console.log(`   - ${templates.length} templates`);
  console.log(`   - ${relatedTips.length} related tips`);
  console.log(`   - ${output.stats.total_sources} unique source(s)\n`);
});

// Write general tips file
const tipsByCategory = {};
allTips.forEach(tip => {
  const cat = tip.category || 'other';
  if (!tipsByCategory[cat]) {
    tipsByCategory[cat] = [];
  }
  tipsByCategory[cat].push(tip);
});

const tipsOutput = {
  category: 'general_tips',
  description: 'Cross-cutting email marketing tips and best practices',
  stats: {
    total_tips: allTips.length,
    categories: Object.keys(tipsByCategory).length,
    total_sources: new Set(allTips.map(t => t.source_url)).size,
    last_updated: new Date().toISOString()
  },
  tips_by_category: tipsByCategory
};

const tipsFilepath = path.join(OUTPUT_DIR, 'general_tips.json');
fs.writeFileSync(tipsFilepath, JSON.stringify(tipsOutput, null, 2));

console.log(`✓ Created general_tips.json`);
console.log(`   - ${allTips.length} tips`);
console.log(`   - ${Object.keys(tipsByCategory).length} tip categories`);
console.log(`   - ${tipsOutput.stats.total_sources} unique source(s)\n`);

// Final summary
console.log('✅ Knowledge base grouping complete!\n');
console.log('📈 Summary:');
console.log(`   - Email categories: ${Object.keys(emailsByCategory).length}`);
console.log(`   - Total templates: ${Object.values(emailsByCategory).reduce((sum, arr) => sum + arr.length, 0)}`);
console.log(`   - Total tips: ${allTips.length}`);
console.log(`   - Output files: ${Object.keys(emailsByCategory).length + 1} (in ${OUTPUT_DIR}/)`);
