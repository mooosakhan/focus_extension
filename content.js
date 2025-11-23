// Content Script for Custom Topic Feed Extension
// Injects a custom topic feed above YouTube homepage

console.log("Content script loaded on:", location.href);

class CustomTopicFeed {
  constructor() {
    this.currentTopics = [];
    this.isLoading = false;
    this.nextPageToken = null;
    this.cache = new Map();
    this.feedContainer = null;
    this.isCollapsed = false;
    
    this.init();
  }

  async init() {
    // Only run on YouTube homepage
    if (!this.isHomepage()) return;
    
    // Initialize extension state
    this.isExtensionActive = true;
    
    // Load user settings
    await this.loadSettings();
    
    // Inject the custom feed (or restore original if no-mode)
    this.injectCustomFeed();
    
    // Set up navigation observer for SPA
    this.setupNavigationObserver();
    
    // Listen for messages from popup
    this.setupMessageListener();
  }

  isHomepage() {
    return window.location.pathname === '/' || window.location.pathname === '';
  }

  async loadSettings() {
    // Load from both sync (settings) and local (state) storage
    const syncResult = await chrome.storage.sync.get(['currentMode', 'topics', 'maxResults', 'order', 'moods']);
    const localResult = await chrome.storage.local.get(['currentMode', 'feedMode']);
    
    // Use local storage for current state if available, fallback to sync
    this.currentMode = localResult.currentMode || syncResult.currentMode || 'custom';
    this.feedMode = localResult.feedMode || 'extension';
    
    // Handle mood-based topics
    if (this.currentMode && this.currentMode !== 'custom' && this.currentMode !== 'no-mode' && this.currentMode !== 'default') {
      // Load from mood
      const moods = syncResult.moods || {};
      const mood = moods[this.currentMode];
      if (mood) {
        this.currentTopics = mood.topics.split(',').map(t => t.trim());
      } else {
        this.currentTopics = ['technology', 'science', 'education'];
      }
    } else if (this.currentMode === 'default') {
      this.currentTopics = ['technology', 'science', 'education', 'news', 'tutorials'];
    } else {
      this.currentTopics = syncResult.topics ? syncResult.topics.split(',').map(t => t.trim()) : ['batman'];
    }
    
    this.maxResults = syncResult.maxResults || 24;
    this.order = syncResult.order || 'relevance';
    
    console.log('Loaded settings:', {
      mode: this.currentMode,
      topics: this.currentTopics,
      maxResults: this.maxResults,
      order: this.order,
      feedMode: this.feedMode
    });
  }

  injectCustomFeed() {
    // If in no-mode, don't inject anything and ensure original feed is visible
    if (this.currentMode === 'no-mode') {
      console.log('No-mode active, restoring original YouTube feed');
      this.restoreOriginalFeed();
      return;
    }
    
    // Wait for YouTube to load
    const targetSelector = '#contents, ytd-rich-grid-renderer, #primary';
    const checkForTarget = () => {
      const target = document.querySelector(targetSelector);
      if (target) {
        this.replaceFeedContainer(target);
        this.loadInitialVideos();
      } else {
        setTimeout(checkForTarget, 500);
      }
    };
    
    checkForTarget();
  }

  replaceFeedContainer(target) {
    // Remove existing container if present
    const existing = document.getElementById('custom-topic-section');
    if (existing) existing.remove();

    // Hide YouTube's original content
    this.hideOriginalFeed(target);

    // Create main container to replace YouTube's feed
    this.feedContainer = document.createElement('div');
    this.feedContainer.id = 'custom-topic-section';
    this.feedContainer.innerHTML = this.getReplacementFeedHTML();
    
    // Replace the target content entirely
    target.parentNode.insertBefore(this.feedContainer, target);
    
    // Add styles
    this.addStyles();
    
    // Setup event listeners
    this.setupEventListeners();
  }

  hideOriginalFeed(target) {
    // Hide YouTube's original feed elements more comprehensively
    const elementsToHide = [
      '#contents',
      'ytd-rich-grid-renderer',
      'ytd-two-column-browse-results-renderer #primary',
      'ytd-browse #primary',
      'ytd-rich-section-renderer',
      'ytd-rich-item-renderer',
      'ytd-video-renderer',
      '.ytd-rich-grid-renderer',
      '.ytd-rich-grid-media',
      '#dismissible.ytd-rich-item-renderer',
      'ytd-rich-grid-media',
      'ytd-compact-video-renderer',
      '#primary #contents > *:not(#custom-topic-section)',
      'ytd-browse[page-subtype="home"] #primary #contents > *'
    ];
    
    elementsToHide.forEach(selector => {
      const elements = document.querySelectorAll(selector);
      elements.forEach(el => {
        if (el && el !== this.feedContainer && el.id !== 'custom-topic-section') {
          el.style.display = 'none';
          el.setAttribute('data-hidden-by-extension', 'true');
        }
      });
    });
    
    // Hide the target element specifically
    if (target && target !== this.feedContainer) {
      target.style.display = 'none';
      target.setAttribute('data-hidden-by-extension', 'true');
    }
    
    // Also hide any child elements in the contents area
    const contentsArea = document.querySelector('#contents');
    if (contentsArea) {
      Array.from(contentsArea.children).forEach(child => {
        if (child.id !== 'custom-topic-section') {
          child.style.display = 'none';
          child.setAttribute('data-hidden-by-extension', 'true');
        }
      });
    }
    
    console.log('Hidden YouTube\'s original feed elements');
  }

  showOriginalFeed() {
    // Restore YouTube's original feed when extension is disabled
    const hiddenElements = document.querySelectorAll('[data-hidden-by-extension="true"]');
    hiddenElements.forEach(el => {
      el.style.display = '';
      el.style.visibility = '';
      el.removeAttribute('data-hidden-by-extension');
    });
    
    // Force refresh of YouTube's content if needed
    const contentsArea = document.querySelector('#contents');
    if (contentsArea) {
      Array.from(contentsArea.children).forEach(child => {
        if (child.id !== 'custom-topic-section') {
          child.style.display = '';
          child.style.visibility = '';
          child.removeAttribute('data-hidden-by-extension');
        }
      });
    }
    
    console.log('Restored YouTube\'s original feed elements');
  }

  restoreOriginalFeed() {
    console.log('Restoring original YouTube feed - No Mode activated');
    
    // Completely remove custom feed and restore original YouTube
    const customSection = document.getElementById('custom-topic-section');
    if (customSection) {
      customSection.remove();
      console.log('Removed custom topic section');
    }
    
    // Restore all hidden YouTube elements
    this.showOriginalFeed();
    
    // Remove any custom styles
    const customStyles = document.getElementById('custom-topic-styles');
    if (customStyles) {
      customStyles.remove();
      console.log('Removed custom styles');
    }
    
    // Force YouTube to refresh its content by triggering a layout update
    setTimeout(() => {
      const contentsArea = document.querySelector('#contents');
      if (contentsArea && contentsArea.children.length === 0) {
        // If contents area is empty, try to trigger YouTube's loading
        window.dispatchEvent(new Event('resize'));
        
        // Try to trigger YouTube's navigation refresh
        const event = new CustomEvent('yt-navigate-finish');
        document.dispatchEvent(event);
      }
    }, 100);
    
    // Mark extension as inactive
    this.isExtensionActive = false;
    
    console.log('Fully restored original YouTube feed - extension is now inactive');
  }

  getReplacementFeedHTML() {
    return `
      <div id="custom-topic-content" class="custom-topic-content-fullscreen">
        <!-- Shorts Section -->
        <div id="custom-shorts-section" class="custom-shorts-section" style="display: none;">
          <div class="custom-shorts-header">
            <h2 class="section-title">Shorts</h2>
          </div>
          <div id="custom-shorts-grid" class="custom-shorts-grid"></div>
        </div>
        
        <!-- Regular Videos Section -->
        <div id="custom-videos-section" class="custom-videos-section">
          <div id="custom-video-grid" class="custom-video-grid-youtube-style">
            <div class="custom-loading">Loading your custom ${topicsList} videos...</div>
          </div>
        </div>
        <div id="custom-error-banner" class="custom-error-banner" style="display: none;">
          <div class="custom-error-content">
            <span class="custom-error-icon">⚠️</span>
            <div class="custom-error-text">
              <strong>API Configuration Required</strong>
              <p>Please configure your YouTube Data API key in background.js file.</p>
            </div>
            <button id="custom-open-options" class="custom-btn custom-btn-primary">Setup Info</button>
          </div>
        </div>
      </div>
    `;
  }

  addStyles() {
    if (document.getElementById('custom-topic-styles')) return;
    
    const style = document.createElement('style');
    style.id = 'custom-topic-styles';
    style.textContent = `
      #custom-topic-section {
        margin: 0;
        background: var(--yt-spec-base-background);
        min-height: calc(100vh - 200px);
        width: 100%;
      }
      


        transition: all 0.2s ease;
      }
      
      .custom-btn:hover {
        background: rgba(255,255,255,0.2);
        border-color: rgba(255,255,255,0.3);
      }
      
      .custom-btn-primary {
        background: #065fd4;
        color: white;
        border-color: #065fd4;
      }
      
      .custom-btn-primary:hover {
        background: #0b6fe8;
      }
      
      .custom-btn-warning {
        background: #ff6b35;
        color: white;
        border-color: #ff6b35;
        font-weight: 500;
      }
      
      .custom-btn-warning:hover {
        background: #e55a2b;
        border-color: #e55a2b;
        transform: translateY(-1px);
        box-shadow: 0 2px 8px rgba(255, 107, 53, 0.4);
      }
      
      .custom-topic-content {
        padding: 20px;
      }
      
      .custom-topic-content-fullscreen {
        padding: 20px;
        min-height: calc(100vh - 300px);
      }
      
      .custom-video-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 16px;
        max-height: 600px;
        overflow-y: auto;
      }
      
      .custom-video-grid-fullscreen {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 20px;
        min-height: 500px;
        max-height: none;
      }
      
      .custom-video-grid-youtube-style {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 20px;
        width: 100%;
        padding: 0 24px;
      }
      
      .custom-shorts-section {
        margin: 0 0 32px 0;
        padding: 0;
        border-bottom: 1px solid var(--yt-spec-10-percent-layer);
        padding-bottom: 24px;
        display: none;
      }
      
      .custom-shorts-header {
        display: flex;
        align-items: center;
        margin-bottom: 16px;
        padding: 0 24px;
      }

      .custom-shorts-header .section-title {
        font-size: 20px;
        font-weight: 600;
        margin: 0;
        color: var(--yt-spec-text-primary);
      }
      
      .section-title {
        font-size: 20px;
        font-weight: 400;
        margin: 16px 0;
        color: var(--yt-spec-text-primary);
      }
      
      .custom-shorts-grid {
        display: flex;
        gap: 12px;
        padding: 0 24px;
        overflow-x: auto;
        scroll-behavior: smooth;
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      
      .custom-shorts-grid::-webkit-scrollbar {
        display: none;
      }
      
      .custom-video-card {
        display: flex;
        flex-direction: column;
        margin-bottom: 20px;
        cursor: pointer;
        background: transparent;
        width: 100%;
      }
      
      .custom-video-content {
        display: flex;
        flex-direction: column;
        width: 100%;
      }
      
      .custom-video-card:hover .custom-video-thumbnail img {
        border-radius: 12px;
      }
      
      .custom-shorts-card {
        flex-shrink: 0;
        width: 162px;
        cursor: pointer;
        transition: transform 0.2s ease;
      }
      
      .custom-shorts-card:hover {
        transform: scale(1.02);
      }
      
      .custom-shorts-thumbnail {
        position: relative;
        width: 162px;
        height: 288px;
        border-radius: 12px;
        overflow: hidden;
        background: var(--yt-spec-general-background-a);
        margin-bottom: 8px;
      }
      
      .custom-shorts-thumbnail img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      
      .custom-video-thumbnail {
        position: relative;
        width: 100%;
        aspect-ratio: 16/9;
        border-radius: 12px;
        overflow: hidden;
        margin-bottom: 12px;
        background: var(--yt-spec-general-background-a);
      }
      
      .custom-video-thumbnail a {
        display: block;
        width: 100%;
        height: 100%;
        text-decoration: none;
      }
      
      .custom-video-thumbnail img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      
      .custom-video-duration {
        position: absolute;
        bottom: 8px;
        right: 8px;
        background: rgba(0,0,0,0.8);
        color: white;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 12px;
        font-weight: 500;
      }
      
      .custom-shorts-card .custom-video-duration {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.5px;
      }
      
      .custom-shorts-content {
        display: flex;
        flex-direction: column;
        width: 100%;
      }
      
      .custom-shorts-thumbnail a {
        display: block;
        width: 100%;
        height: 100%;
        text-decoration: none;
        position: relative;
      }
      
      .shorts-overlay {
        position: absolute;
        bottom: 12px;
        left: 12px;
        display: flex;
        align-items: center;
        gap: 6px;
        color: white;
        font-size: 12px;
        font-weight: 500;
        text-shadow: 0 1px 2px rgba(0,0,0,0.6);
      }
      
      .shorts-icon {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .shorts-label {
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      
      .custom-shorts-info {
        padding: 0;
      }
      
      .custom-shorts-title {
        margin: 0;
      }
      
      .custom-shorts-title a {
        font-size: 14px;
        font-weight: 500;
        color: var(--yt-spec-text-primary);
        line-height: 1.4;
        text-decoration: none;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      
      .custom-shorts-meta {
        margin-top: 6px;
        color: var(--yt-spec-text-secondary);
        font-size: 12px;
      }
      
      .custom-video-info {
        display: flex;
        flex-direction: column;
        padding: 0;
        gap: 8px;
      }
      
      .custom-video-title {
        margin: 0;
        padding: 0;
      }
      
      .custom-video-title a {
        font-size: 16px;
        font-weight: 500;
        line-height: 1.4;
        color: var(--yt-spec-text-primary);
        text-decoration: none;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      
      .custom-video-title a:hover {
        color: var(--yt-spec-text-primary);
      }
      
      .custom-shorts-content {
        display: flex;
        flex-direction: column;
        width: 100%;
      }
      
      .custom-shorts-thumbnail {
        position: relative;
        width: 162px;
        height: 288px;
        border-radius: 12px;
        overflow: hidden;
        background: var(--yt-spec-general-background-a);
        margin-bottom: 12px;
      }
      
      .custom-shorts-thumbnail a {
        display: block;
        width: 100%;
        height: 100%;
        text-decoration: none;
        position: relative;
      }
      
      .shorts-overlay {
        position: absolute;
        bottom: 12px;
        left: 12px;
        display: flex;
        align-items: center;
        gap: 6px;
        color: white;
        font-size: 12px;
        font-weight: 500;
        text-shadow: 0 1px 2px rgba(0,0,0,0.6);
      }
      
      .shorts-icon {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .shorts-label {
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      
      .custom-shorts-info {
        padding: 0;
      }
      
      .custom-shorts-title {
        margin: 0;
      }
      
      .custom-shorts-title a {
        font-size: 14px;
        font-weight: 500;
        color: var(--yt-spec-text-primary);
        line-height: 1.4;
        text-decoration: none;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      
      .custom-shorts-meta {
        margin-top: 6px;
        color: var(--yt-spec-text-secondary);
        font-size: 12px;
      }
      
      .custom-video-channel {
        color: var(--yt-spec-text-secondary);
        font-size: 13px;
        margin-bottom: 4px;
        text-decoration: none;
      }
      
      .custom-video-channel:hover {
        color: var(--yt-spec-text-primary);
      }
      
      .custom-video-meta {
        color: var(--yt-spec-text-secondary);
        font-size: 13px;
        display: flex;
        gap: 8px;
      }
      
      .custom-loading {
        text-align: center;
        padding: 40px;
        color: var(--yt-spec-text-secondary);
        font-size: 16px;
      }
      
      .custom-error-banner {
        background: #fef7e0;
        border: 1px solid #f0d000;
        border-radius: 8px;
        padding: 16px;
        margin: 16px 0;
      }
      
      .custom-error-content {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      
      .custom-error-icon {
        font-size: 24px;
        color: #f0d000;
      }
      
      .custom-error-text {
        flex: 1;
      }
      
      .custom-error-text strong {
        color: #333;
        display: block;
        margin-bottom: 4px;
      }
      
      .custom-error-text p {
        margin: 0;
        color: #666;
        font-size: 14px;
      }
      
      @media (max-width: 768px) {
        .custom-video-grid {
          grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
          gap: 12px;
        }
        
        .custom-topic-header {
          flex-direction: column;
          gap: 12px;
          align-items: flex-start;
        }
        
        .custom-topic-controls {
          align-self: flex-end;
        }
      }
    `;
    
    document.head.appendChild(style);
  }

  setupEventListeners() {
    // Setup info button (for error banner)
    const openOptionsBtn = document.getElementById('custom-open-options');
    openOptionsBtn?.addEventListener('click', () => {
      alert('To configure the API key:\n\n1. Open background.js file in the extension folder\n2. Replace "YOUR_API_KEY" with your actual YouTube Data API v3 key\n3. Reload the extension in chrome://extensions/\n\nSee README.md for detailed instructions on getting an API key.');
    });
    
    // Infinite scroll on page scroll
    window.addEventListener('scroll', this.debounce(() => this.handleScroll(), 200));
  }

  setupNavigationObserver() {
    // Watch for YouTube SPA navigation
    const observer = new MutationObserver(() => {
      if (this.isHomepage()) {
        // Only act if extension is supposed to be active
        if (this.currentMode !== 'no-mode' && this.isExtensionActive !== false) {
          if (!document.getElementById('custom-topic-section')) {
            this.injectCustomFeed();
          }
        } else if (this.currentMode === 'no-mode' || this.isExtensionActive === false) {
          this.restoreOriginalFeed();
        }
      } else if (!this.isHomepage()) {
        // Always restore original feed when leaving homepage
        this.showOriginalFeed();
        document.getElementById('custom-topic-section')?.remove();
        this.isExtensionActive = true; // Reset for next homepage visit
      }
    });
    
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'REFRESH_FEED') {
        this.loadSettings().then(() => {
          this.refreshFeed();
          sendResponse({ success: true });
        });
        return true;
      }
      
      if (message.type === 'UPDATE_TOPICS') {
        this.currentTopics = message.topics;
        this.refreshFeed();
        sendResponse({ success: true });
      }
      
      if (message.type === 'RESTORE_ORIGINAL') {
        console.log('Received RESTORE_ORIGINAL message');
        this.restoreOriginalFeed();
        chrome.storage.local.set({ feedMode: 'original' });
        sendResponse({ success: true });
      }
      
      if (message.type === 'SHOW_EXTENSION_FEED') {
        console.log('Received SHOW_EXTENSION_FEED message');
        this.showExtensionFeed();
        sendResponse({ success: true });
      }
    });
  }

  async loadInitialVideos() {
    console.log('Loading initial videos for topics:', this.currentTopics);
    if (this.currentTopics.length === 0) {
      console.log('No topics configured, skipping video load');
      return;
    }
    
    // Reset loading state for fresh start
    this.isLoading = false;
    this.nextPageToken = null;
    this.cache.clear();
    
    const query = this.currentTopics.join(' OR ');
    console.log('Search query:', query);
    await this.loadVideos(query);
  }

  async refreshFeed() {
    console.log('Refreshing feed, current loading state:', this.isLoading);
    // Force reset loading state in case it's stuck
    this.isLoading = false;
    
    await this.loadSettings();
    
    // Save current state locally for persistence
    await chrome.storage.local.set({
      currentMode: this.currentMode,
      feedMode: this.feedMode
    });
    
    // If switched to no-mode, restore original feed
    if (this.currentMode === 'no-mode') {
      this.restoreOriginalFeed();
      return;
    }
    
    // If no custom section exists, inject it
    if (!document.getElementById('custom-topic-section')) {
      this.injectCustomFeed();
      return;
    }
    
    await this.loadInitialVideos();
  }

  async showExtensionFeed() {
    console.log('Showing extension feed...');
    
    // Hide original feed elements
    this.hideOriginalFeed();
    
    // Save state locally
    await chrome.storage.local.set({
      feedMode: 'extension',
      currentMode: this.currentMode || 'default'
    });
    
    // Create or show custom feed
    if (!document.getElementById('custom-topic-section')) {
      this.injectCustomFeed();
    } else {
      const customSection = document.getElementById('custom-topic-section');
      if (customSection) {
        customSection.style.display = 'block';
      }
    }
    
    // Load default extension feed
    this.loadDefaultExtensionFeed();
    
    // Mark extension as active
    this.isExtensionActive = true;
    
    console.log('Extension feed is now active');
  }

  async loadDefaultExtensionFeed() {
    console.log('Loading default extension feed...');
    
    // Set default topics
    this.currentTopics = ['technology', 'science', 'education', 'news', 'tutorials'];
    this.currentMode = 'default';
    
    // Update both sync and local storage
    await chrome.storage.sync.set({ currentMode: 'default' });
    await chrome.storage.local.set({ currentMode: 'default' });
    
    // Load videos
    await this.loadInitialVideos();
  }

  // Helper method to reset stuck loading state
  resetLoadingState() {
    console.log('Manually resetting loading state from:', this.isLoading);
    this.isLoading = false;
    const loadingDiv = document.querySelector('.custom-loading');
    if (loadingDiv) {
      loadingDiv.textContent = 'Click refresh to try again';
    }
  }



  async loadVideos(query, pageToken = null) {
    if (this.isLoading) {
      console.log('Already loading videos, skipping');
      return;
    }
    
    this.isLoading = true;
    console.log('Loading videos with query:', query, 'pageToken:', pageToken);
    console.log('Current loading state set to:', this.isLoading);
    
    try {
      // Add timeout protection
      const messagePromise = chrome.runtime.sendMessage({
        type: 'SEARCH_VIDEOS',
        q: query,
        maxResults: this.maxResults,
        order: this.order,
        pageToken: pageToken
      });
      
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Request timeout after 10 seconds')), 10000)
      );
      
      const response = await Promise.race([messagePromise, timeoutPromise]);
      console.log('Received response from background:', response);
      
      if (response.error) {
        console.error('API error:', response.error, response.message);
        this.showError(response.error, response.message);
        return;
      }
      
      console.log('Got', response.items ? response.items.length : 0, 'videos');
      this.hideError();
      this.renderVideos(response.items, !pageToken);
      this.nextPageToken = response.nextPageToken;
      
    } catch (error) {
      console.error('Error loading videos:', error);
      console.error('Error details:', error.message, error.stack);
      this.showError('NETWORK_ERROR', 'Failed to load videos: ' + error.message);
    } finally {
      this.isLoading = false;
      console.log('Video loading completed, isLoading reset to:', this.isLoading);
      
      // If we still don't have any videos, show a message
      const videoGrid = document.getElementById('custom-video-grid');
      if (videoGrid && videoGrid.children.length === 1 && videoGrid.querySelector('.custom-loading')) {
        console.log('No videos loaded, updating loading message');
        const loadingDiv = videoGrid.querySelector('.custom-loading');
        if (loadingDiv) {
          loadingDiv.textContent = 'No videos found. Try different topics.';
        }
      }
    }
  }

  renderVideos(videos, clearExisting = false) {
    console.log('Rendering', videos ? videos.length : 0, 'videos, clearExisting:', clearExisting);
    const videoGrid = document.getElementById('custom-video-grid');
    const shortsGrid = document.getElementById('custom-shorts-grid');
    const shortsSection = document.getElementById('custom-shorts-section');
    
    if (!videoGrid) {
      console.error('Video grid element not found');
      return;
    }
    
    if (clearExisting) {
      videoGrid.innerHTML = '';
      if (shortsGrid) shortsGrid.innerHTML = '';
      if (shortsSection) shortsSection.style.display = 'none';
    }
    
    if (!videos || videos.length === 0) {
      console.log('No videos to render');
      return;
    }
    
    const regularVideos = [];
    const shortsVideos = [];
    
    // Separate Shorts and regular videos
    videos.forEach(video => {
      const duration = video.contentDetails?.duration;
      if (duration && this.isShortVideo(duration)) {
        shortsVideos.push(video);
      } else {
        regularVideos.push(video);
      }
    });
    
    // Render Shorts
    if (shortsVideos.length > 0 && shortsGrid) {
      if (shortsSection) shortsSection.style.display = 'block';
      shortsVideos.forEach(video => {
        const card = this.createShortsCard(video);
        shortsGrid.appendChild(card);
      });
    }
    
    // Render regular videos
    regularVideos.forEach(video => {
      const card = this.createVideoCard(video);
      videoGrid.appendChild(card);
    });
    
    // Add loading indicator if there's more content
    if (this.nextPageToken && !videoGrid.querySelector('.custom-loading')) {
      const loading = document.createElement('div');
      loading.className = 'custom-loading';
      loading.textContent = 'Scroll for more...';
      videoGrid.appendChild(loading);
    }
  }

  isShortVideo(duration) {
    if (!duration) return false;
    
    const match = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
    if (!match) return false;
    
    const hours = parseInt(match[1]) || 0;
    const minutes = parseInt(match[2]) || 0;
    const seconds = parseInt(match[3]) || 0;
    
    const totalSeconds = hours * 3600 + minutes * 60 + seconds;
    return totalSeconds <= 60; // 60 seconds or less = Short
  }

  openShortsPlayer(videoId) {
    console.log('Opening Shorts player for:', videoId);
    
    // Navigate to Shorts URL - YouTube will handle the Shorts player
    window.location.href = `/shorts/${videoId}`;
  }

  createShortsCard(video) {
    const card = document.createElement('div');
    card.className = 'custom-shorts-card ytd-rich-item-renderer';
    
    const thumbnail = video.snippet.thumbnails?.medium?.url || video.snippet.thumbnails?.default?.url;
    const viewCount = this.formatViewCount(video.statistics?.viewCount);
    
    card.innerHTML = `
      <div class="custom-shorts-content ytd-rich-grid-renderer">
        <div class="custom-shorts-thumbnail ytd-thumbnail">
          <a href="/shorts/${video.id}" class="ytd-thumbnail-link shorts-link">
            <img src="${thumbnail}" alt="${video.snippet.title}" loading="lazy">
            <div class="shorts-overlay">
              <div class="shorts-icon">
                <svg viewBox="0 0 24 24" width="16" height="16">
                  <path fill="currentColor" d="M10 14.65v-5.3L15 12l-5 2.65zm7.77-4.33c-.77-.32-1.2-.5-1.2-.5L18 9.06c1.84-.96 2.53-3.23 1.56-5.06s-3.24-2.53-5.07-1.56L6 6.94c-1.29.68-2.07 2.04-2 3.49.07 1.42.93 2.67 2.22 3.25.03.01 1.2.5 1.2.5L6 14.93c-1.83.97-2.53 3.24-1.56 5.07.97 1.83 3.24 2.53 5.07 1.56l8.5-4.5c1.29-.68 2.06-2.04 1.99-3.49-.07-1.42-.94-2.68-2.23-3.25z"/>
                </svg>
              </div>
              <span class="shorts-label">Shorts</span>
            </div>
          </a>
        </div>
        <div class="custom-shorts-info">
          <h3 class="custom-shorts-title ytd-rich-grid-renderer">
            <a href="/shorts/${video.id}" class="shorts-link">${video.snippet.title}</a>
          </h3>
          <div class="custom-shorts-meta">
            <span class="view-count">${viewCount} views</span>
          </div>
        </div>
      </div>
    `;
    
    // Add click handler for Shorts player
    card.addEventListener('click', (e) => {
      e.preventDefault();
      this.openShortsPlayer(video.id);
    });
    
    return card;
  }

  createVideoCard(video) {
    const card = document.createElement('div');
    card.className = 'custom-video-card ytd-rich-item-renderer';
    
    const thumbnail = video.snippet.thumbnails?.medium?.url || video.snippet.thumbnails?.default?.url;
    const duration = this.formatDuration(video.contentDetails?.duration);
    const viewCount = this.formatViewCount(video.statistics?.viewCount);
    const publishTime = this.formatPublishTime(video.snippet.publishedAt);
    
    card.innerHTML = `
      <div class="custom-video-content ytd-rich-grid-media-renderer">
        <div class="custom-video-thumbnail ytd-thumbnail">
          <a href="/watch?v=${video.id}" class="ytd-thumbnail-link">
            <img src="${thumbnail}" alt="${video.snippet.title}" loading="lazy">
            ${duration ? `<div class="custom-video-duration ytd-thumbnail-overlay-time-status-renderer">${duration}</div>` : ''}
          </a>
        </div>
        <div class="custom-video-info ytd-rich-grid-media-renderer">
          <h3 class="custom-video-title ytd-rich-grid-media-renderer">
            <a href="/watch?v=${video.id}" class="ytd-rich-grid-media-renderer">${video.snippet.title}</a>
          </h3>
          <div class="custom-video-meta ytd-video-meta-block">
            <div class="custom-video-channel ytd-channel-name">
              <a href="/channel/${video.snippet.channelId}" class="yt-simple-endpoint">
                ${video.snippet.channelTitle}
              </a>
            </div>
            <div class="custom-video-stats">
              <span class="view-count">${viewCount} views</span>
              <span class="separator">•</span>
              <span class="publish-time">${publishTime}</span>
            </div>
          </div>
        </div>
      </div>
    `;
    
    return card;
  }

  handleScroll() {
    if (!this.nextPageToken || this.isLoading) return;
    
    // Check if user has scrolled near bottom of page
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const windowHeight = window.innerHeight;
    const documentHeight = document.documentElement.scrollHeight;
    
    if (scrollTop + windowHeight >= documentHeight - 1000) {
      console.log('Near bottom, loading more videos...');
      const query = this.currentTopics.join(' OR ');
      this.loadVideos(query, this.nextPageToken);
    }
  }

  toggleOriginalFeed() {
    const hiddenElements = document.querySelectorAll('[data-hidden-by-extension="true"]');
    const restoreBtn = document.getElementById('custom-restore-btn');
    
    if (hiddenElements.length > 0 && hiddenElements[0].style.display === 'none') {
      // Currently hidden, show YouTube's original feed
      this.showOriginalFeed();
      if (restoreBtn) {
        restoreBtn.querySelector('span').textContent = '🙈';
        restoreBtn.title = 'Hide YouTube\'s original feed';
      }
      console.log('Showing YouTube\'s original feed alongside custom feed');
    } else {
      // Currently shown, hide YouTube's original feed
      const target = document.querySelector('#contents, ytd-rich-grid-renderer, #primary');
      if (target) this.hideOriginalFeed(target);
      if (restoreBtn) {
        restoreBtn.querySelector('span').textContent = '👁️';
        restoreBtn.title = 'Show YouTube\'s original feed';
      }
      console.log('Hiding YouTube\'s original feed');
    }
  }

  async switchToOriginalFeed() {
    console.log('Switching to original YouTube feed - removing all extension content');
    
    // Set mode to no-mode in storage
    try {
      await chrome.storage.sync.set({ currentMode: 'no-mode' });
      console.log('Set mode to no-mode in storage');
    } catch (error) {
      console.error('Error setting no-mode:', error);
    }
    
    // Update local state
    this.currentMode = 'no-mode';
    this.isExtensionActive = false;
    
    // Immediately restore original YouTube feed
    this.restoreOriginalFeed();
    
    // Show confirmation message
    this.showTemporaryMessage('Switched to Original YouTube Feed! 🏠');
  }

  showTemporaryMessage(message) {
    // Create and show a temporary message overlay
    const messageDiv = document.createElement('div');
    messageDiv.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #28a745;
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      z-index: 10000;
      font-size: 16px;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      animation: slideInRight 0.3s ease;
    `;
    messageDiv.textContent = message;
    
    // Add CSS animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(messageDiv);
    
    // Remove message after 3 seconds
    setTimeout(() => {
      messageDiv.remove();
      style.remove();
    }, 3000);
  }

  openPopup() {
    // This will be handled by the browser action
    console.log('Opening popup via browser action');
  }

  showError(errorType, message) {
    const errorBanner = document.getElementById('custom-error-banner');
    const videoGrid = document.getElementById('custom-video-grid');
    
    if (errorBanner && videoGrid) {
      let errorText = message || 'An error occurred';
      
      if (errorType === 'NO_API_KEY') {
        errorText = 'Please configure your YouTube Data API key in background.js file.';
      } else if (errorType === 'QUOTA_EXCEEDED') {
        errorText = 'YouTube API quota exceeded. Please try again later or check your API key.';
      }
      
      errorBanner.querySelector('.custom-error-text p').textContent = errorText;
      errorBanner.style.display = 'block';
      videoGrid.innerHTML = '';
    }
  }

  hideError() {
    const errorBanner = document.getElementById('custom-error-banner');
    if (errorBanner) {
      errorBanner.style.display = 'none';
    }
  }

  // Utility functions
  formatDuration(duration) {
    if (!duration) return '';
    
    const match = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
    if (!match) return '';
    
    const hours = parseInt(match[1]) || 0;
    const minutes = parseInt(match[2]) || 0;
    const seconds = parseInt(match[3]) || 0;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    } else {
      return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
  }

  formatViewCount(viewCount) {
    if (!viewCount) return '0 views';
    
    const count = parseInt(viewCount);
    if (count < 1000) return `${count} views`;
    if (count < 1000000) return `${(count / 1000).toFixed(1)}K views`;
    if (count < 1000000000) return `${(count / 1000000).toFixed(1)}M views`;
    return `${(count / 1000000000).toFixed(1)}B views`;
  }

  formatPublishTime(publishedAt) {
    if (!publishedAt) return '';
    
    const now = new Date();
    const published = new Date(publishedAt);
    const diffMs = now - published;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
  }

  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }
}

// Initialize the extension when the page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new CustomTopicFeed());
} else {
  new CustomTopicFeed();
}
