const fs = require('fs');
const path = require('path');

const KB_DIR = 'knowledge_base';

if (!fs.existsSync(KB_DIR)) {
  console.error('❌ knowledge_base/ directory not found');
  console.error('   Run group-by-category.js first to generate knowledge base files');
  process.exit(1);
}

const files = fs.readdirSync(KB_DIR).filter(f => f.endsWith('.json'));

if (files.length === 0) {
  console.error('❌ No JSON files in knowledge_base/');
  console.error('   Run group-by-category.js first');
  process.exit(1);
}

console.log('📊 Knowledge Base Completeness Check\n');
console.log('=' .repeat(60) + '\n');

let totalTemplates = 0;
let totalTips = 0;
let issuesFound = 0;
let warningsFound = 0;

files.forEach(filename => {
  const filepath = path.join(KB_DIR, filename);
  const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));

  if (filename === 'general_tips.json') {
    // Process tips file
    const tipCount = Object.values(data.tips_by_category || {})
      .reduce((sum, arr) => sum + arr.length, 0);
    totalTips += tipCount;

    console.log(`📝 ${filename}`);
    console.log(`   Total tips: ${tipCount}`);
    console.log(`   Categories: ${Object.keys(data.tips_by_category || {}).length}`);
    console.log(`   Sources: ${data.stats?.total_sources || 'unknown'}`);

    // Check tip quality
    Object.entries(data.tips_by_category || {}).forEach(([cat, tips]) => {
      tips.forEach((tip, index) => {
        if (!tip.tip_content || tip.tip_content.length < 30) {
          console.warn(`   ⚠️  ${cat}[${index}]: tip content too short (${tip.tip_content?.length || 0} chars)`);
          warningsFound++;
        }

        if (!tip.tip_title || tip.tip_title.length < 10) {
          console.warn(`   ⚠️  ${cat}[${index}]: tip title too short`);
          warningsFound++;
        }

        if (!tip.id) {
          console.error(`   ❌ ${cat}[${index}]: missing ID`);
          issuesFound++;
        }
      });
    });

    console.log('');

  } else {
    // Process email category file
    const templateCount = data.templates ? data.templates.length : 0;
    totalTemplates += templateCount;

    console.log(`📧 ${filename}`);
    console.log(`   Category: ${data.category || 'unknown'}`);
    console.log(`   Templates: ${templateCount}`);
    console.log(`   Related tips: ${data.related_tips ? data.related_tips.length : 0}`);
    console.log(`   Sources: ${data.stats?.total_sources || 'unknown'}`);

    if (templateCount === 0) {
      console.warn(`   ⚠️  No templates in this category`);
      warningsFound++;
    }

    // Check template completeness
    if (data.templates) {
      data.templates.forEach((t, index) => {
        const issues = [];

        // Check required fields
        if (!t.id) issues.push('missing ID');
        if (!t.type || t.type !== 'email_template') issues.push('invalid type');
        if (!t.category) issues.push('missing category');
        if (!t.email) issues.push('missing email object');
        if (!t.email?.subject_line) issues.push('missing subject_line');
        if (!t.email?.body_markdown) issues.push('missing body_markdown');
        if (!t.key_tactics || !Array.isArray(t.key_tactics)) issues.push('missing key_tactics array');
        if (t.key_tactics && t.key_tactics.length === 0) issues.push('empty key_tactics');

        if (issues.length > 0) {
          console.error(`   ❌ Template ${index} (${t.id || 'no-id'}): ${issues.join(', ')}`);
          issuesFound += issues.length;
        }

        // Check quality warnings
        if (t.key_tactics && t.key_tactics.length < 2) {
          console.warn(`   ⚠️  Template ${index} (${t.id}): only ${t.key_tactics.length} tactic(s), recommend 3-5`);
          warningsFound++;
        }

        // Check for very short tactics
        if (t.key_tactics) {
          const shortTactics = t.key_tactics.filter(tactic =>
            typeof tactic === 'string' && tactic.length < 20
          );
          if (shortTactics.length > 0) {
            console.warn(`   ⚠️  Template ${index} (${t.id}): has ${shortTactics.length} suspiciously short tactic(s)`);
            warningsFound++;
          }
        }

        // Check for very short body
        if (t.email?.body_markdown && t.email.body_markdown.length < 50) {
          console.warn(`   ⚠️  Template ${index} (${t.id}): body is very short (${t.email.body_markdown.length} chars)`);
          warningsFound++;
        }

        // Check for missing metadata
        if (!t.metadata || !t.metadata.company) {
          console.warn(`   ⚠️  Template ${index} (${t.id}): missing company name in metadata`);
          warningsFound++;
        }
      });
    }

    console.log('');
  }
});

console.log('=' .repeat(60));
console.log('\n📈 Overall Summary:\n');
console.log(`   Total files: ${files.length}`);
console.log(`   Total templates: ${totalTemplates}`);
console.log(`   Total tips: ${totalTips}`);
console.log(`   Email categories: ${files.length - 1}`); // Subtract general_tips.json
console.log('');
console.log(`   ❌ Critical issues: ${issuesFound}`);
console.log(`   ⚠️  Warnings: ${warningsFound}`);
console.log('');

// Quality assessment
const totalItems = totalTemplates + totalTips;
if (totalItems === 0) {
  console.log('❌ FAILED: No items found in knowledge base');
  process.exit(1);
} else if (issuesFound > 0) {
  console.log('❌ FAILED: Knowledge base has critical issues that need fixing');
  process.exit(1);
} else if (warningsFound > 5) {
  console.log('⚠️  NEEDS IMPROVEMENT: Knowledge base has several quality warnings');
  console.log('   Consider reviewing and improving the extraction logic');
} else if (warningsFound > 0) {
  console.log('✅ PASSED: Knowledge base is complete with minor warnings');
} else {
  console.log('✅ EXCELLENT: Knowledge base is complete with no issues!');
}

// Recommendations
console.log('\n💡 Recommendations:\n');

if (totalTemplates < 5) {
  console.log('   - Process more URLs to reach target of 5+ email templates');
}

if (totalTips < 5) {
  console.log('   - Try to extract more tips from existing content');
}

if (files.length < 4) {
  console.log('   - Diversify content to cover more email categories');
}

const avgTacticsPerTemplate = totalTemplates > 0
  ? (files
      .filter(f => f !== 'general_tips.json')
      .map(f => JSON.parse(fs.readFileSync(path.join(KB_DIR, f), 'utf8')))
      .reduce((sum, data) => {
        const tactics = (data.templates || []).reduce((t, template) =>
          t + (template.key_tactics?.length || 0), 0);
        return sum + tactics;
      }, 0) / totalTemplates).toFixed(1)
  : 0;

console.log(`   - Average tactics per template: ${avgTacticsPerTemplate} (target: 3-5)`);

console.log('\n');
