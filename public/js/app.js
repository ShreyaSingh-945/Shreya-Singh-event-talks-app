// Application State
let allUpdates = [];
let filteredUpdates = [];
let currentFilter = 'all';
let currentSearchQuery = '';

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const filterButtons = document.querySelectorAll('.filter-btn');
const notesGrid = document.getElementById('notes-grid');
const feedInfoBar = document.getElementById('feed-info');
const entriesCountSpan = document.getElementById('entries-count');

// State Views
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');
const retryBtn = document.getElementById('retry-btn');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const submitTweetBtn = document.getElementById('submit-tweet-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const charWarningMsg = document.getElementById('char-warning-msg');
const modalNoteDate = document.getElementById('modal-note-date');
const modalNoteType = document.getElementById('modal-note-type');
const modalNoteSnippet = document.getElementById('modal-note-snippet');

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
});

// Event Listeners Setup
function setupEventListeners() {
    refreshBtn.addEventListener('click', fetchReleaseNotes);
    retryBtn.addEventListener('click', fetchReleaseNotes);
    resetFiltersBtn.addEventListener('click', resetFilters);
    
    // Search
    searchInput.addEventListener('input', handleSearchInput);
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        handleSearchInput();
    });

    // Category Filtering
    filterButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            filterButtons.forEach(b => b.classList.remove('active'));
            const button = e.currentTarget;
            button.classList.add('active');
            currentFilter = button.dataset.type;
            applyFiltersAndSearch();
        });
    });

    // Modal Close Events
    closeModalBtn.addEventListener('click', closeTweetModal);
    cancelTweetBtn.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });

    // Textarea character checking
    tweetTextarea.addEventListener('input', updateCharCounter);

    // Tweet Submission
    submitTweetBtn.addEventListener('click', executeTweet);
}

// Fetch Release Notes RSS Proxy
async function fetchReleaseNotes() {
    showState('loading');
    refreshIcon.classList.add('spinning');
    refreshBtn.disabled = true;

    try {
        const response = await fetch('/api/release-notes');
        if (!response.ok) {
            throw new Error(`Server returned HTTP ${response.status} (${response.statusText})`);
        }
        
        const xmlText = await response.text();
        parseFeedXml(xmlText);
        showToast('Successfully updated release notes', 'success');
    } catch (error) {
        console.error('Error fetching release notes:', error);
        errorMessage.textContent = error.message || 'Could not connect to the proxy service.';
        showState('error');
        showToast('Failed to fetch release notes feed', 'error');
    } finally {
        refreshIcon.classList.remove('spinning');
        refreshBtn.disabled = false;
    }
}

// Parse Feed XML in the browser
function parseFeedXml(xmlText) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
    
    // Check for parsing errors
    const parserError = xmlDoc.querySelector('parsererror');
    if (parserError) {
        throw new Error('Failed to parse feed XML content: ' + parserError.textContent);
    }

    const entries = xmlDoc.querySelectorAll('entry');
    const parsedUpdates = [];

    entries.forEach((entry, entryIdx) => {
        const titleEl = entry.querySelector('title');
        const updatedEl = entry.querySelector('updated');
        const idEl = entry.querySelector('id');
        const contentEl = entry.querySelector('content');

        const dateStr = titleEl ? titleEl.textContent.stripHTML().trim() : 'Unknown Date';
        const entryId = idEl ? idEl.textContent.trim() : `entry-${entryIdx}`;
        const contentHtml = contentEl ? contentEl.textContent : '';

        // Leverage the browser's DOM parser to parse HTML content and split by sub-updates (h3 headers)
        const contentContainer = document.createElement('div');
        contentContainer.innerHTML = contentHtml;

        const childNodes = Array.from(contentContainer.childNodes);
        
        let currentSubUpdate = null;
        let subUpdateIndex = 0;

        childNodes.forEach((node) => {
            // Check if it's an H3 node representing the section header
            if (node.nodeType === Node.ELEMENT_NODE && node.tagName.toLowerCase() === 'h3') {
                // If we already started an update, push it to our list before starting a new one
                if (currentSubUpdate) {
                    parsedUpdates.push(currentSubUpdate);
                }

                const typeText = node.textContent.trim();
                subUpdateIndex++;

                currentSubUpdate = {
                    id: `${entryId}-sub-${subUpdateIndex}`,
                    date: dateStr,
                    type: typeText, // e.g., "Feature", "Announcement", "Deprecation", "Fixed"
                    contentHtml: '',
                    snippetText: '',
                    elementNodes: []
                };
            } else if (currentSubUpdate) {
                // Collect sibling nodes belonging to the current h3
                currentSubUpdate.elementNodes.push(node);
            }
        });

        // Push the final sub-update
        if (currentSubUpdate) {
            parsedUpdates.push(currentSubUpdate);
        }

        // If an entry contains no H3s (or is styled differently), capture it as a general Update
        if (subUpdateIndex === 0 && contentHtml.trim().length > 0) {
            const docFragment = document.createElement('div');
            docFragment.innerHTML = contentHtml;
            parsedUpdates.push({
                id: `${entryId}-sub-0`,
                date: dateStr,
                type: 'Update',
                contentHtml: contentHtml,
                snippetText: docFragment.textContent.trim().substring(0, 300)
            });
        }
    });

    // Post-process updates: render outerHTML and extract text snippet
    allUpdates = parsedUpdates.map(update => {
        // If it was parsed via child element nodes
        if (update.elementNodes) {
            const container = document.createElement('div');
            update.elementNodes.forEach(node => {
                container.appendChild(node.cloneNode(true));
            });
            update.contentHtml = container.innerHTML.trim();
            update.snippetText = cleanSnippetText(container.textContent);
            delete update.elementNodes; // clear DOM references
        }
        return update;
    });

    // Update screen
    applyFiltersAndSearch();
}

// Clean helper to extract plain text snippet for Twitter character constraints
function cleanSnippetText(text) {
    if (!text) return '';
    return text
        .replace(/\s+/g, ' ')  // Collapse multiple spaces/newlines
        .replace(/&nbsp;/g, ' ')
        .trim();
}

// Handle inputs in the search box
function handleSearchInput() {
    currentSearchQuery = searchInput.value.toLowerCase().trim();
    clearSearchBtn.style.display = currentSearchQuery ? 'block' : 'none';
    applyFiltersAndSearch();
}

// Apply searches and filter rules to allUpdates
function applyFiltersAndSearch() {
    filteredUpdates = allUpdates.filter(update => {
        // 1. Filter Category Type Match
        let typeMatch = false;
        const normalizedType = update.type.toLowerCase();
        
        if (currentFilter === 'all') {
            typeMatch = true;
        } else if (currentFilter === 'feature' && normalizedType.includes('feature')) {
            typeMatch = true;
        } else if (currentFilter === 'announcement' && normalizedType.includes('announcement')) {
            typeMatch = true;
        } else if (currentFilter === 'deprecation' && (normalizedType.includes('deprecation') || normalizedType.includes('deprecated'))) {
            typeMatch = true;
        } else if (currentFilter === 'fixed' && (normalizedType.includes('fixed') || normalizedType.includes('bug') || normalizedType.includes('security'))) {
            typeMatch = true;
        }

        // 2. Search Keyword Query Match
        let searchMatch = true;
        if (currentSearchQuery) {
            const textToSearch = `${update.date} ${update.type} ${update.snippetText}`.toLowerCase();
            searchMatch = textToSearch.includes(currentSearchQuery);
        }

        return typeMatch && searchMatch;
    });

    renderGrid();
}

// Render dynamic elements to the notes-grid container
function renderGrid() {
    notesGrid.innerHTML = '';
    
    if (allUpdates.length === 0) {
        showState('error');
        errorMessage.textContent = "No entries were found in the feed. Please verify the RSS source.";
        return;
    }

    if (filteredUpdates.length === 0) {
        showState('empty');
        return;
    }

    showState('grid');
    entriesCountSpan.textContent = filteredUpdates.length;

    filteredUpdates.forEach(update => {
        const card = document.createElement('article');
        card.className = 'note-card';
        card.dataset.id = update.id;
        
        // Setup type badge dynamic class
        let typeBadgeClass = 'badge-update';
        const typeLower = update.type.toLowerCase();
        if (typeLower.includes('feature')) typeBadgeClass = 'badge-feature';
        else if (typeLower.includes('announcement')) typeBadgeClass = 'badge-announcement';
        else if (typeLower.includes('deprecation') || typeLower.includes('deprecated')) typeBadgeClass = 'badge-deprecation';
        else if (typeLower.includes('fixed') || typeLower.includes('bug')) typeBadgeClass = 'badge-fixed';

        card.innerHTML = `
            <div class="note-meta">
                <span class="note-date">
                    <i class="fa-regular fa-calendar"></i>
                    ${update.date}
                </span>
                <span class="badge-tag ${typeBadgeClass}">${update.type}</span>
            </div>
            <div class="note-content">
                ${update.contentHtml}
            </div>
            <div class="note-actions">
                <button class="btn-card-tweet" title="Select and Tweet update">
                    <i class="fa-brands fa-x-twitter"></i>
                    <span>Tweet This</span>
                </button>
            </div>
        `;

        // Card Selection Event
        card.addEventListener('click', (e) => {
            // Check if user clicked on an anchor link inside card content (don't select card in that case)
            if (e.target.tagName.toLowerCase() === 'a') return;
            
            // Toggle selection state
            const isSelected = card.classList.contains('selected');
            document.querySelectorAll('.note-card').forEach(c => c.classList.remove('selected'));
            
            if (!isSelected) {
                card.classList.add('selected');
            }
        });

        // Dedicated Tweet Button Action
        const tweetBtn = card.querySelector('.btn-card-tweet');
        tweetBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // prevent card selection toggle
            openTweetModal(update);
        });

        notesGrid.appendChild(card);
    });
}

// Show/Hide page loading, grid or error state panels
function showState(state) {
    loadingState.style.display = state === 'loading' ? 'flex' : 'none';
    errorState.style.display = state === 'error' ? 'flex' : 'none';
    emptyState.style.display = state === 'empty' ? 'flex' : 'none';
    notesGrid.style.display = state === 'grid' ? 'flex' : 'none';
    feedInfoBar.style.display = (state === 'grid' || state === 'empty') ? 'flex' : 'none';
}

// Reset filters to All and clear keyword text
function resetFilters() {
    searchInput.value = '';
    currentSearchQuery = '';
    clearSearchBtn.style.display = 'none';
    
    filterButtons.forEach(b => b.classList.remove('active'));
    document.querySelector('.filter-btn[data-type="all"]').classList.add('active');
    currentFilter = 'all';
    
    applyFiltersAndSearch();
}

// Opens the customized share composer dialog
function openTweetModal(update) {
    // Style type preview badge
    modalNoteDate.textContent = update.date;
    modalNoteType.textContent = update.type;
    
    modalNoteType.className = 'badge-tag';
    const typeLower = update.type.toLowerCase();
    if (typeLower.includes('feature')) modalNoteType.classList.add('badge-feature');
    else if (typeLower.includes('announcement')) modalNoteType.classList.add('badge-announcement');
    else if (typeLower.includes('deprecation') || typeLower.includes('deprecated')) modalNoteType.classList.add('badge-deprecation');
    else if (typeLower.includes('fixed') || typeLower.includes('bug')) modalNoteType.classList.add('badge-fixed');
    else modalNoteType.classList.add('badge-update');

    modalNoteSnippet.textContent = update.snippetText;

    // Build standard high-quality tweet body initial draft
    const basePrefix = `BigQuery ${update.type} (${update.date}): `;
    const baseSuffix = `\n\nRead more: https://cloud.google.com/bigquery/docs/release-notes #BigQuery #GoogleCloud`;
    
    // Character checks
    const targetLength = 280;
    const reservedChars = basePrefix.length + baseSuffix.length;
    const availableSnippetChars = targetLength - reservedChars;
    
    let displaySnippet = update.snippetText;
    if (displaySnippet.length > availableSnippetChars) {
        displaySnippet = displaySnippet.substring(0, availableSnippetChars - 4) + '...';
    }

    tweetTextarea.value = `${basePrefix}${displaySnippet}${baseSuffix}`;
    
    // Open Modal Transition
    tweetModal.style.display = 'flex';
    tweetTextarea.focus();
    updateCharCounter();
}

function closeTweetModal() {
    tweetModal.style.display = 'none';
}

// Character counter and limit verification
function updateCharCounter() {
    const count = tweetTextarea.value.length;
    charCounter.textContent = `${count} / 280`;

    // Visual indicators
    if (count > 280) {
        charCounter.className = 'char-counter danger';
        charWarningMsg.style.display = 'block';
        charWarningMsg.textContent = 'Too long! Limit is 280 characters.';
        submitTweetBtn.disabled = true;
    } else if (count >= 250) {
        charCounter.className = 'char-counter warning';
        charWarningMsg.style.display = 'block';
        charWarningMsg.textContent = 'Approaching limit';
        submitTweetBtn.disabled = false;
    } else {
        charCounter.className = 'char-counter';
        charWarningMsg.style.display = 'none';
        submitTweetBtn.disabled = false;
    }
}

// Call Twitter Web Intent
function executeTweet() {
    const text = tweetTextarea.value;
    if (text.length > 280) {
        showToast('Tweet content exceeds the 280 character limit!', 'error');
        return;
    }

    const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(shareUrl, '_blank', 'width=550,height=420,toolbar=no,menubar=no,scrollbars=yes');
    
    closeTweetModal();
    showToast('Redirected to Twitter to publish!', 'success');
}

// Custom Toast notification element helper
function showToast(message, type = 'info') {
    const toastContainer = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = 'fa-circle-info';
    if (type === 'success') icon = 'fa-circle-check';
    if (type === 'error') icon = 'fa-circle-exclamation';

    toast.innerHTML = `
        <i class="fa-solid ${icon}"></i>
        <span>${message}</span>
    `;

    toastContainer.appendChild(toast);
    
    // Auto-remove toast
    setTimeout(() => {
        toast.style.animation = 'slideInRight 0.3s reverse forwards';
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 4000);
}

// Helper prototypes to strip unwanted HTML entities
String.prototype.stripHTML = function() {
    return this.replace(/<[^>]*>/g, '');
};
