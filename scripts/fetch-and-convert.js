const fs = require('fs');
const path = require('path');
const axios = require('axios');
const TurndownService = require('turndown');
const cheerio = require('cheerio');

const OUTPUT_DIR = 'raw_markdown';

// Create output directory
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

const urlFile = process.argv[2];
if (!urlFile) {
  console.error('Usage: node fetch-and-convert.js <url-file>');
  process.exit(1);
}

if (!fs.existsSync(urlFile)) {
  console.error(`Error: File '${urlFile}' not found`);
  process.exit(1);
}

const urls = fs.readFileSync(urlFile, 'utf8')
  .trim()
  .split('\n')
  .filter(url => url.trim() !== '');

if (urls.length === 0) {
  console.error('Error: No URLs found in file');
  process.exit(1);
}

const turndownService = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-'
});

// Preserve image alt text and URLs
turndownService.keep(['img']);
turndownService.addRule('images', {
  filter: 'img',
  replacement: function(content, node) {
    const alt = node.getAttribute('alt') || '';
    const src = node.getAttribute('src') || '';
    const title = node.getAttribute('title') || '';
    if (title) {
      return `![${alt}](${src} "${title}")`;
    }
    return `![${alt}](${src})`;
  }
});

async function fetchAndConvert(url, index) {
  try {
    console.log(`[${index + 1}/${urls.length}] Fetching: ${url}`);

    // Fetch HTML
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      },
      timeout: 30000
    });

    const html = response.data;

    // Parse and clean HTML
    const $ = cheerio.load(html);

    // Remove unwanted elements
    $(
      'script, style, nav, header, footer, ' +
      '.advertisement, .ad, .ads, .sidebar, ' +
      '.nav, .navigation, .menu, ' +
      '.cookie-notice, .popup, .modal, ' +
      '[role="navigation"], [role="banner"], [role="complementary"]'
    ).remove();

    // Try to get main content with common selectors
    let mainContent = null;
    const contentSelectors = [
      'main',
      'article',
      '[role="main"]',
      '.content',
      '.main-content',
      '.article-content',
      '.post-content',
      '#content',
      '#main-content',
      'body'
    ];

    for (const selector of contentSelectors) {
      const element = $(selector);
      if (element.length > 0) {
        mainContent = element.first().html();
        console.log(`   ✓ Found content using selector: ${selector}`);
        break;
      }
    }

    if (!mainContent) {
      console.warn('   ⚠️  Could not find main content, using full body');
      mainContent = $('body').html();
    }

    // Convert to Markdown
    const markdown = turndownService.turndown(mainContent || html);

    // Clean up excessive whitespace
    const cleanedMarkdown = markdown
      .replace(/\n{4,}/g, '\n\n\n')  // Max 3 newlines
      .replace(/[ \t]+$/gm, '')       // Trim trailing spaces
      .trim();

    // Add metadata
    const output = `---
source_url: ${url}
fetched_at: ${new Date().toISOString()}
---

${cleanedMarkdown}
`;

    // Save to file
    const filename = `article_${String(index + 1).padStart(3, '0')}.md`;
    const filepath = path.join(OUTPUT_DIR, filename);
    fs.writeFileSync(filepath, output);

    const stats = fs.statSync(filepath);
    const sizeKB = (stats.size / 1024).toFixed(2);
    console.log(`   ✓ Saved to ${filepath} (${sizeKB} KB)`);

    return true;
  } catch (error) {
    console.error(`   ✗ Failed to fetch ${url}:`);
    console.error(`   Error: ${error.message}`);

    // Save error log
    const errorLog = {
      url,
      error: error.message,
      timestamp: new Date().toISOString()
    };

    const errorFile = path.join(OUTPUT_DIR, `error_${String(index + 1).padStart(3, '0')}.json`);
    fs.writeFileSync(errorFile, JSON.stringify(errorLog, null, 2));
    console.error(`   ✗ Error log saved to ${errorFile}`);

    return false;
  }
}

(async () => {
  console.log(`\n📥 Starting HTML fetch and conversion...`);
  console.log(`Found ${urls.length} URL(s) to process\n`);

  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < urls.length; i++) {
    const url = urls[i].trim();
    if (!url) continue;

    const success = await fetchAndConvert(url, i);
    if (success) {
      successCount++;
    } else {
      failCount++;
    }

    // Be polite to servers - wait between requests
    if (i < urls.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  console.log(`\n✅ Conversion complete!`);
  console.log(`   Success: ${successCount}`);
  console.log(`   Failed: ${failCount}`);
  console.log(`\nMarkdown files saved to: ${OUTPUT_DIR}/`);
})();
