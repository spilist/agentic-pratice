const fs = require('fs');
const path = require('path');
const Ajv = require('ajv');
const addFormats = require('ajv-formats').default;

const SCHEMA_PATH = path.join(__dirname, '../schemas/structured_content.schema.json');
const INPUT_DIR = 'structured_json';

// Get input file
const jsonFile = process.argv[2];

if (!jsonFile) {
  // Validate all JSON files in structured_json directory
  if (!fs.existsSync(INPUT_DIR)) {
    console.error(`Error: Directory '${INPUT_DIR}' not found`);
    process.exit(1);
  }

  const files = fs.readdirSync(INPUT_DIR).filter(f => f.endsWith('.json'));
  if (files.length === 0) {
    console.error(`Error: No JSON files found in ${INPUT_DIR}/`);
    process.exit(1);
  }

  console.log(`📋 Validating ${files.length} JSON file(s)...\n`);

  let allValid = true;
  files.forEach(file => {
    const valid = validateFile(path.join(INPUT_DIR, file));
    if (!valid) allValid = false;
  });

  if (allValid) {
    console.log('\n✅ All files are valid!');
    process.exit(0);
  } else {
    console.log('\n❌ Some files have validation errors');
    process.exit(1);
  }
} else {
  if (!fs.existsSync(jsonFile)) {
    console.error(`Error: File '${jsonFile}' not found`);
    process.exit(1);
  }

  const valid = validateFile(jsonFile);
  process.exit(valid ? 0 : 1);
}

function validateFile(jsonPath) {
  console.log(`📄 Validating: ${jsonPath}`);

  try {
    // Load schema
    const schema = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'));

    // Load JSON to validate
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

    // Setup validator
    const ajv = new Ajv({
      allErrors: true,
      verbose: true
    });
    addFormats(ajv);

    const validate = ajv.compile(schema);

    // Validate against schema
    const valid = validate(data);

    if (!valid) {
      console.error('   ❌ Schema validation failed:');
      validate.errors.forEach(err => {
        const path = err.instancePath || 'root';
        const message = err.message;
        const detail = err.params ? JSON.stringify(err.params) : '';
        console.error(`      ${path}: ${message} ${detail}`);
      });
      console.log('');
      return false;
    }

    // Additional quality checks
    let warnings = 0;

    if (!data.items || data.items.length === 0) {
      console.warn('   ⚠️  No items extracted (empty array)');
      warnings++;
    }

    data.items.forEach((item, index) => {
      if (item.type === 'email_template') {
        // Check for missing optional but important fields
        if (!item.metadata || !item.metadata.company) {
          console.warn(`   ⚠️  Item ${index}: email template missing company name`);
          warnings++;
        }

        if (!item.key_tactics || item.key_tactics.length === 0) {
          console.error(`   ❌ Item ${index}: email template has no key_tactics (required)`);
          return false;
        }

        if (item.key_tactics.length < 2) {
          console.warn(`   ⚠️  Item ${index}: email template has only ${item.key_tactics.length} tactic(s), recommend 3-5`);
          warnings++;
        }

        // Check for suspiciously short tactics
        item.key_tactics.forEach((tactic, tIdx) => {
          if (tactic.length < 20) {
            console.warn(`   ⚠️  Item ${index}, tactic ${tIdx}: tactic is very short (${tactic.length} chars)`);
            warnings++;
          }
        });

        if (item.email && item.email.body_markdown) {
          if (item.email.body_markdown.length < 50) {
            console.warn(`   ⚠️  Item ${index}: email body is suspiciously short (${item.email.body_markdown.length} chars)`);
            warnings++;
          }
        }

        if (!item.email || !item.email.subject_line) {
          console.error(`   ❌ Item ${index}: email template missing subject_line (required)`);
          return false;
        }
      }

      if (item.type === 'tip') {
        if (!item.tip_content || item.tip_content.length < 30) {
          console.warn(`   ⚠️  Item ${index}: tip content is too short (${item.tip_content?.length || 0} chars)`);
          warnings++;
        }

        if (!item.tip_title || item.tip_title.length < 10) {
          console.warn(`   ⚠️  Item ${index}: tip title is too short`);
          warnings++;
        }
      }
    });

    // Success summary
    const emailCount = data.items.filter(i => i.type === 'email_template').length;
    const tipCount = data.items.filter(i => i.type === 'tip').length;

    console.log(`   ✅ Valid JSON (${data.items.length} items)`);
    console.log(`      - Email templates: ${emailCount}`);
    console.log(`      - Tips: ${tipCount}`);

    if (warnings > 0) {
      console.log(`      - Warnings: ${warnings}`);
    }

    console.log('');
    return true;

  } catch (error) {
    console.error(`   ❌ Error: ${error.message}`);
    console.log('');
    return false;
  }
}
