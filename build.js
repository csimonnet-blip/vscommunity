#!/usr/bin/env node
/**
 * VS Community — Build Script
 * Reads markdown blog posts from /blog/ and injects them into index.html
 * as a JSON array in the DEFAULT_DATA.blog property.
 */

const fs = require('fs');
const path = require('path');

const BLOG_DIR = path.join(__dirname, 'blog');
const HTML_FILE = path.join(__dirname, 'index.html');

function parseFrontmatter(content) {
    const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!match) return { meta: {}, body: content };

    const meta = {};
    const lines = match[1].split('\n');
    let currentKey = null;
    let inArray = false;

    for (const line of lines) {
        if (line.match(/^(\w+):\s*$/)) {
            // Key with no value = start of array
            currentKey = line.match(/^(\w+):/)[1];
            meta[currentKey] = [];
            inArray = true;
        } else if (inArray && line.match(/^\s+-\s+(.+)/)) {
            meta[currentKey].push(line.match(/^\s+-\s+(.+)/)[1].replace(/^["']|["']$/g, ''));
        } else if (line.match(/^(\w+):\s*(.+)/)) {
            const [, key, val] = line.match(/^(\w+):\s*(.+)/);
            inArray = false;
            let v = val.replace(/^["']|["']$/g, '');
            if (v === 'true') v = true;
            else if (v === 'false') v = false;
            meta[key] = v;
            currentKey = key;
        }
    }

    return { meta, body: match[2].trim() };
}

// Read all blog posts
const posts = [];
if (fs.existsSync(BLOG_DIR)) {
    const files = fs.readdirSync(BLOG_DIR).filter(f => f.endsWith('.md')).sort().reverse();
    for (const file of files) {
        const content = fs.readFileSync(path.join(BLOG_DIR, file), 'utf-8');
        const { meta, body } = parseFrontmatter(content);
        posts.push({
            title: meta.title || 'Sans titre',
            date: meta.date || '2025-01-01',
            cover: meta.cover || '',
            content: body,
            video: meta.video || '',
            tags: Array.isArray(meta.tags) ? meta.tags.join(', ') : (meta.tags || 'Actualités'),
            published: meta.published !== false
        });
    }
}

console.log(`Found ${posts.length} blog posts`);

// Read HTML and replace blog data
let html = fs.readFileSync(HTML_FILE, 'utf-8');

// Find and replace the blog array in DEFAULT_DATA
const blogArrayRegex = /blog:\s*\[[\s\S]*?\n\s*\]\s*\n\};/;
const newBlogData = `blog: ${JSON.stringify(posts, null, 8).replace(/^/gm, '    ').trim()}\n};`;

if (blogArrayRegex.test(html)) {
    html = html.replace(blogArrayRegex, newBlogData);
    fs.writeFileSync(HTML_FILE, html);
    console.log('Blog data injected into index.html ✓');
} else {
    console.error('Could not find blog array in DEFAULT_DATA');
    process.exit(1);
}
