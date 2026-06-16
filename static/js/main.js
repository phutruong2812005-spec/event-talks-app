// ==========================================================================
// STATE MANAGEMENT
// ==========================================================================
let allReleaseNotes = []; // Stores all fetched release notes entries
let selectedUpdate = null; // Currently selected update object: { date, link, updateObj, elementId }
const TWITTER_CHAR_LIMIT = 280;

// ==========================================================================
// DOM ELEMENTS
// ==========================================================================
const feedContainer = document.getElementById('feed-container');
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const typeFilter = document.getElementById('type-filter');
const resultsCount = document.getElementById('results-count');
const toastContainer = document.getElementById('toast-container');

// Stats elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statIssues = document.getElementById('stat-issues');
const statChanges = document.getElementById('stat-changes');
const statCards = document.querySelectorAll('.stat-card');

// Composer elements
const composerCard = document.getElementById('tweet-composer-card');
const emptyState = document.getElementById('composer-empty-state');
const activeState = document.getElementById('composer-active-state');
const previewDate = document.getElementById('composer-preview-date');
const previewBadge = document.getElementById('composer-preview-badge');
const previewSnippet = document.getElementById('composer-preview-snippet');
const tweetTextArea = document.getElementById('tweet-text');
const charCountText = document.getElementById('char-count-text');
const progressCircle = document.getElementById('char-progress-circle');
const warningText = document.getElementById('composer-warning');
const copyBtn = document.getElementById('copy-tweet-btn');
const sendBtn = document.getElementById('send-tweet-btn');
const clearSelectBtn = document.getElementById('clear-selection-btn');

// ==========================================================================
// INIT & EVENT LISTENERS
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();

    // Refresh action
    refreshBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });

    // Search input handlers
    searchInput.addEventListener('input', () => {
        toggleClearSearchButton();
        renderFeed();
    });
    
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        toggleClearSearchButton();
        renderFeed();
        searchInput.focus();
    });

    // Filter dropdown change
    typeFilter.addEventListener('change', renderFeed);

    // Stats card filtering shortcut
    statCards.forEach(card => {
        card.addEventListener('click', () => {
            const filterValue = card.getAttribute('data-filter');
            if (filterValue) {
                typeFilter.value = filterValue;
                renderFeed();
                // Scroll toolbar into view if needed
                typeFilter.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });
    });

    // Composer inputs and character counting
    tweetTextArea.addEventListener('input', updateCharCount);

    // Composer actions
    copyBtn.addEventListener('click', copyTweetText);
    sendBtn.addEventListener('click', publishTweet);
    clearSelectBtn.addEventListener('click', clearSelection);
});

// ==========================================================================
// DATA FETCHING
// ==========================================================================
async function fetchReleaseNotes(isManualRefresh = false) {
    showLoadingState();
    
    try {
        const response = await fetch('/api/release-notes');
        const data = await response.json();
        
        if (data.status === 'success') {
            allReleaseNotes = data.entries || [];
            
            // Render UI
            updateStats();
            renderFeed();
            
            if (isManualRefresh) {
                showToast('Release notes successfully updated!', 'success');
            }
        } else {
            showToast(data.message || 'Failed to parse release notes.', 'error');
            renderEmptyFeedState('Error loading feed: ' + (data.message || 'Unknown error'));
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showToast('Network error: Could not reach backend server.', 'error');
        renderEmptyFeedState('Could not fetch release notes. Check your internet connection.');
    } finally {
        hideLoadingState();
    }
}

function showLoadingState() {
    refreshBtn.disabled = true;
    refreshIcon.classList.add('spinning');
    
    // Render skeleton elements
    feedContainer.innerHTML = `
        <div class="skeleton-group">
            <div class="skeleton-date"></div>
            <div class="skeleton-card"></div>
            <div class="skeleton-card"></div>
        </div>
        <div class="skeleton-group" style="margin-top: 1.5rem;">
            <div class="skeleton-date"></div>
            <div class="skeleton-card"></div>
        </div>
    `;
}

function hideLoadingState() {
    refreshBtn.disabled = false;
    refreshIcon.classList.remove('spinning');
}

// ==========================================================================
// CALCULATE STATS
// ==========================================================================
function updateStats() {
    let total = 0;
    let features = 0;
    let issues = 0;
    let changes = 0;
    
    allReleaseNotes.forEach(entry => {
        if (entry.updates && Array.isArray(entry.updates)) {
            entry.updates.forEach(up => {
                total++;
                const type = up.type.toLowerCase();
                if (type === 'feature') features++;
                else if (type === 'issue') issues++;
                else if (type === 'changed') changes++;
            });
        }
    });
    
    statTotal.textContent = total;
    statFeatures.textContent = features;
    statIssues.textContent = issues;
    statChanges.textContent = changes;
}

// ==========================================================================
// SEARCH & FILTER FEED RENDERING
// ==========================================================================
function renderFeed() {
    const searchVal = searchInput.value.toLowerCase().trim();
    const selectedType = typeFilter.value; // 'all', 'Feature', 'Issue', etc.
    
    let renderedCount = 0;
    feedContainer.innerHTML = '';
    
    allReleaseNotes.forEach((entry, entryIdx) => {
        // Filter updates within this entry
        const matchingUpdates = entry.updates.filter(up => {
            // Type filter matching
            const matchesType = (selectedType === 'all' || up.type === selectedType);
            
            // Search string matching
            const matchesSearch = (!searchVal || 
                up.type.toLowerCase().includes(searchVal) || 
                up.text.toLowerCase().includes(searchVal) || 
                entry.date.toLowerCase().includes(searchVal)
            );
            
            return matchesType && matchesSearch;
        });
        
        if (matchingUpdates.length > 0) {
            // Create Date Header
            const dateGroup = document.createElement('div');
            dateGroup.className = 'date-group';
            
            const dateDivider = document.createElement('div');
            dateDivider.className = 'date-divider';
            dateDivider.innerHTML = `
                <span class="date-text">${entry.date}</span>
                <div class="date-line"></div>
            `;
            dateGroup.appendChild(dateDivider);
            
            // Create Card for each matching update
            matchingUpdates.forEach((up, upIdx) => {
                renderedCount++;
                const cardId = `card-${entryIdx}-${upIdx}`;
                
                // Determine badge class
                let badgeClass = 'badge-update';
                const lowerType = up.type.toLowerCase();
                if (lowerType === 'feature') badgeClass = 'badge-feature';
                else if (lowerType === 'issue') badgeClass = 'badge-issue';
                else if (lowerType === 'changed') badgeClass = 'badge-changed';
                else if (lowerType === 'deprecation') badgeClass = 'badge-deprecation';
                
                // Determine icon based on type
                let badgeIcon = 'fa-circle-info';
                if (lowerType === 'feature') badgeIcon = 'fa-star';
                else if (lowerType === 'issue') badgeIcon = 'fa-triangle-exclamation';
                else if (lowerType === 'changed') badgeIcon = 'fa-sliders';
                else if (lowerType === 'deprecation') badgeIcon = 'fa-ban';
                
                const card = document.createElement('div');
                card.className = 'update-card';
                card.id = cardId;
                
                // Check if this card was the selected one
                const isSelected = selectedUpdate && 
                                   selectedUpdate.date === entry.date && 
                                   selectedUpdate.updateObj.text === up.text;
                                   
                if (isSelected) {
                    card.classList.add('selected');
                    // Update the element reference in state in case list re-rendered
                    selectedUpdate.elementId = cardId;
                }
                
                card.innerHTML = `
                    <div class="card-header-meta">
                        <span class="badge ${badgeClass}">
                            <i class="fa-solid ${badgeIcon}"></i> ${up.type}
                        </span>
                        <div class="select-indicator">
                            <i class="fa-solid fa-check"></i>
                        </div>
                    </div>
                    <div class="card-body">
                        ${up.html}
                    </div>
                    <div class="card-footer">
                        <button class="card-tweet-action-btn" title="Compose Tweet about this update">
                            <i class="fa-brands fa-x-twitter"></i> Select to Tweet
                        </button>
                    </div>
                `;
                
                // Add select click handlers
                card.addEventListener('click', (e) => {
                    // Ignore clicks on hyperlinks inside body so user can still open links
                    if (e.target.tagName.toLowerCase() === 'a') {
                        return;
                    }
                    toggleCardSelection(entry.date, entry.link, up, cardId);
                });
                
                dateGroup.appendChild(card);
            });
            
            feedContainer.appendChild(dateGroup);
        }
    });
    
    // Update results count label
    resultsCount.textContent = `Showing ${renderedCount} update${renderedCount !== 1 ? 's' : ''}`;
    
    if (renderedCount === 0) {
        renderEmptyFeedState(
            searchVal || selectedType !== 'all' 
                ? 'No updates match your filters. Try clearing search or selecting "All Types".'
                : 'No release notes available.'
        );
    }
}

function toggleClearSearchButton() {
    if (searchInput.value.length > 0) {
        clearSearchBtn.style.display = 'block';
    } else {
        clearSearchBtn.style.display = 'none';
    }
}

function renderEmptyFeedState(message) {
    feedContainer.innerHTML = `
        <div class="empty-feed-container">
            <div class="empty-feed-icon">
                <i class="fa-regular fa-folder-open"></i>
            </div>
            <h3>No Updates Found</h3>
            <p>${message}</p>
        </div>
    `;
}

// ==========================================================================
// CARD SELECTION & COMPOSER SETUP
// ==========================================================================
function toggleCardSelection(date, entryLink, updateObj, cardId) {
    const cardEl = document.getElementById(cardId);
    
    // If clicking already selected card, clear selection
    if (selectedUpdate && selectedUpdate.elementId === cardId) {
        clearSelection();
        return;
    }
    
    // Remove selected style from previous selected card
    if (selectedUpdate) {
        const prevCard = document.getElementById(selectedUpdate.elementId);
        if (prevCard) prevCard.classList.remove('selected');
    }
    
    // Select new card
    selectedUpdate = {
        date: date,
        link: entryLink,
        updateObj: updateObj,
        elementId: cardId
    };
    
    cardEl.classList.add('selected');
    composerCard.classList.add('has-selection');
    
    // Update Composer Form
    emptyState.style.display = 'none';
    activeState.style.display = 'flex';
    
    previewDate.textContent = date;
    previewBadge.textContent = updateObj.type;
    
    // Style the badge based on type
    previewBadge.className = 'badge';
    const lowerType = updateObj.type.toLowerCase();
    if (lowerType === 'feature') previewBadge.classList.add('badge-feature');
    else if (lowerType === 'issue') previewBadge.classList.add('badge-issue');
    else if (lowerType === 'changed') previewBadge.classList.add('badge-changed');
    else if (lowerType === 'deprecation') previewBadge.classList.add('badge-deprecation');
    else previewBadge.classList.add('badge-update');
    
    previewSnippet.textContent = updateObj.text;
    
    // Generate draft tweet text
    tweetTextArea.value = generateInitialTweetText(date, entryLink, updateObj);
    updateCharCount();
    
    // Scroll composer into view on mobile
    if (window.innerWidth <= 1024) {
        composerCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function clearSelection() {
    if (selectedUpdate) {
        const cardEl = document.getElementById(selectedUpdate.elementId);
        if (cardEl) cardEl.classList.remove('selected');
    }
    
    selectedUpdate = null;
    composerCard.classList.remove('has-selection');
    
    activeState.style.display = 'none';
    emptyState.style.display = 'flex';
}

function generateInitialTweetText(date, entryLink, updateObj) {
    const header = `BigQuery ${updateObj.type} (${date}):`;
    
    // We want to fit the text + link + hashtags in under 280 chars
    // Structure: Header + content + link + hashtags
    const hashtags = "\n\n#BigQuery #GCP #CloudRun";
    const linkText = `\n\nDetails: ${entryLink}`;
    
    const availableLength = TWITTER_CHAR_LIMIT - header.length - linkText.length - hashtags.length - 5; // buffer
    
    let summaryText = updateObj.text.replace(/\s+/g, ' '); // Clean duplicate whitespaces
    
    if (summaryText.length > availableLength) {
        summaryText = summaryText.substring(0, availableLength - 3) + "...";
    }
    
    return `${header}\n"${summaryText}"${linkText}${hashtags}`;
}

// ==========================================================================
// TWEET COMPOSER LOGIC & INTERACTIONS
// ==========================================================================
function updateCharCount() {
    const currentLength = tweetTextArea.value.length;
    const remainingChars = TWITTER_CHAR_LIMIT - currentLength;
    
    charCountText.textContent = remainingChars;
    
    // Progress Ring logic
    const radius = 9;
    const circumference = 2 * Math.PI * radius; // ~56.54
    const percentage = Math.max(0, Math.min(100, (currentLength / TWITTER_CHAR_LIMIT) * 100));
    const offset = circumference - (percentage / 100) * circumference;
    
    progressCircle.style.strokeDashoffset = offset;
    
    // Update colors based on limits
    if (remainingChars < 0) {
        // Exceeded limits
        progressCircle.style.stroke = '#f43f5e'; // rose red
        charCountText.style.color = '#f43f5e';
        warningText.style.display = 'block';
        sendBtn.disabled = true;
        sendBtn.style.opacity = '0.5';
        sendBtn.style.cursor = 'not-allowed';
    } else if (remainingChars <= 20) {
        // Getting close
        progressCircle.style.stroke = '#f59e0b'; // amber orange
        charCountText.style.color = '#f59e0b';
        warningText.style.display = 'none';
        sendBtn.disabled = false;
        sendBtn.style.opacity = '1';
        sendBtn.style.cursor = 'pointer';
    } else {
        // Safe range
        progressCircle.style.stroke = '#3b82f6'; // google blue
        charCountText.style.color = '#94a3b8';
        warningText.style.display = 'none';
        sendBtn.disabled = false;
        sendBtn.style.opacity = '1';
        sendBtn.style.cursor = 'pointer';
    }
}

function copyTweetText() {
    const textToCopy = tweetTextArea.value;
    
    navigator.clipboard.writeText(textToCopy)
        .then(() => {
            showToast('Tweet text copied to clipboard!', 'success');
        })
        .catch(err => {
            console.error('Failed to copy text: ', err);
            showToast('Failed to copy text. Please select and copy manually.', 'error');
        });
}

function publishTweet() {
    const tweetText = tweetTextArea.value;
    if (tweetText.length > TWITTER_CHAR_LIMIT) {
        showToast('Tweet text is too long!', 'error');
        return;
    }
    
    const encodedText = encodeURIComponent(tweetText);
    const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
    
    // Open in new tab
    window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
    showToast('Redirecting to Twitter/X...', 'success');
}

// ==========================================================================
// TOAST NOTIFICATIONS SYSTEM
// ==========================================================================
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const icon = document.createElement('i');
    icon.className = `toast-icon fa-solid ${type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation'}`;
    
    const text = document.createElement('span');
    text.textContent = message;
    
    toast.appendChild(icon);
    toast.appendChild(text);
    toastContainer.appendChild(toast);
    
    // Trigger slide out and destroy
    setTimeout(() => {
        toast.classList.add('fade-out');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 4000);
}
