// Popup Script for Custom Topic Feed Extension with Mood System

class PopupManager {
  constructor() {
    this.elements = {
      moodSelect: document.getElementById('moodSelect'),
      customTopicsSection: document.getElementById('customTopicsSection'),
      topicsInput: document.getElementById('topicsInput'),
      maxResultsSelect: document.getElementById('maxResultsSelect'),
      orderSelect: document.getElementById('orderSelect'),
      saveBtn: document.getElementById('saveBtn'),
      refreshBtn: document.getElementById('refreshBtn'),
      toggleFeedBtn: document.getElementById('toggleFeedBtn'),
      openOptionsBtn: document.getElementById('openOptionsBtn'),
      statusMessage: document.getElementById('statusMessage'),
      
      // Mood system elements
      addMoodBtn: document.getElementById('addMoodBtn'),
      moodsList: document.getElementById('moodsList'),
      moodForm: document.getElementById('moodForm'),
      moodNameInput: document.getElementById('moodNameInput'),
      moodTopicsInput: document.getElementById('moodTopicsInput'),
      saveMoodBtn: document.getElementById('saveMoodBtn'),
      cancelMoodBtn: document.getElementById('cancelMoodBtn')
    };
    
    this.currentMoods = {};
    this.editingMoodId = null;
    this.init();
  }
  
  async init() {
    await this.loadSettings();
    await this.loadMoods();
    this.setupEventListeners();
    this.updateUI();
  }
  
  async loadSettings() {
    try {
      const result = await chrome.storage.sync.get(['currentMode', 'topics', 'maxResults', 'order']);
      const localResult = await chrome.storage.local.get(['feedMode']);
      
      this.elements.moodSelect.value = result.currentMode || 'no-mode';
      this.elements.topicsInput.value = result.topics || 'batman';
      this.elements.maxResultsSelect.value = result.maxResults || '20';
      this.elements.orderSelect.value = result.order || 'relevance';
      
      // Update toggle button based on current feed mode
      this.updateToggleButtonText(localResult.feedMode || 'extension');
    } catch (error) {
      console.error('Error loading settings:', error);
      this.showStatus('Error loading settings', 'error');
    }
  }

  async loadMoods() {
    try {
      const result = await chrome.storage.sync.get(['moods']);
      this.currentMoods = result.moods || {
        'default': { name: 'Default Feed', topics: 'technology, science, education, news, tutorials', id: 'default' },
        'family': { name: 'Family Mode', topics: 'films, cartoons, movies', id: 'family' },
        'gaming': { name: 'Gaming Mode', topics: 'gaming, esports, reviews', id: 'gaming' }
      };
      this.updateMoodsList();
      this.updateMoodSelect();
    } catch (error) {
      console.error('Error loading moods:', error);
    }
  }
  
  setupEventListeners() {
    // Mode selector
    this.elements.moodSelect.addEventListener('change', () => this.handleModeChange());
    
    // Save button
    this.elements.saveBtn.addEventListener('click', () => this.handleSave());
    
    // Refresh button
    this.elements.refreshBtn.addEventListener('click', () => this.handleRefresh());
    
    // Toggle feed button
    this.elements.toggleFeedBtn.addEventListener('click', () => this.handleToggleFeed());
    
    // Open options button
    this.elements.openOptionsBtn.addEventListener('click', () => this.handleOpenOptions());
    
    // Mood system events
    this.elements.addMoodBtn.addEventListener('click', () => this.showMoodForm());
    this.elements.saveMoodBtn.addEventListener('click', () => this.handleSaveMood());
    this.elements.cancelMoodBtn.addEventListener('click', () => this.hideMoodForm());
    
    // Enter key handlers
    this.elements.topicsInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.handleSave();
    });
    
    this.elements.moodTopicsInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.handleSaveMood();
    });
  }
  
  async handleSave() {
    const topics = this.elements.topicsInput.value.trim();
    const maxResults = parseInt(this.elements.maxResultsSelect.value);
    const order = this.elements.orderSelect.value;
    
    if (!topics) {
      this.showStatus('Please enter at least one topic', 'error');
      return;
    }
    
    // Validate topics format
    const topicsList = topics.split(',').map(t => t.trim()).filter(t => t);
    if (topicsList.length === 0) {
      this.showStatus('Please enter valid topics', 'error');
      return;
    }
    
    try {
      this.setLoadingState(this.elements.saveBtn, true);
      
      // Save settings
      await chrome.storage.sync.set({
        topics: topicsList.join(', '),
        maxResults: maxResults,
        order: order
      });
      
      // Notify content script to refresh
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs[0] && tabs[0].url && tabs[0].url.includes('youtube.com')) {
        try {
          await chrome.tabs.sendMessage(tabs[0].id, {
            type: 'REFRESH_FEED'
          });
        } catch (error) {
          console.log('Content script not ready, settings saved anyway');
        }
      }
      
      this.showStatus('Settings saved successfully!', 'success');
      
      // Auto-close popup after success
      setTimeout(() => {
        window.close();
      }, 1500);
      
    } catch (error) {
      console.error('Error saving settings:', error);
      this.showStatus('Error saving settings', 'error');
    } finally {
      this.setLoadingState(this.elements.saveBtn, false);
    }
  }
  
  async handleRefresh() {
    try {
      this.setLoadingState(this.elements.refreshBtn, true);
      
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs[0] && tabs[0].url && tabs[0].url.includes('youtube.com')) {
        await chrome.tabs.sendMessage(tabs[0].id, {
          type: 'REFRESH_FEED'
        });
        this.showStatus('Feed refreshed!', 'success');
      } else {
        this.showStatus('Please open YouTube homepage', 'warning');
      }
    } catch (error) {
      console.error('Error refreshing feed:', error);
      this.showStatus('Error refreshing feed', 'error');
    } finally {
      this.setLoadingState(this.elements.refreshBtn, false);
    }
  }
  
  async handleToggleFeed() {
    try {
      this.setLoadingState(this.elements.toggleFeedBtn, true);
      
      const localResult = await chrome.storage.local.get(['feedMode']);
      const currentFeedMode = localResult.feedMode || 'extension';
      
      if (currentFeedMode === 'original') {
        // Switch back to extension feed with default topics
        await chrome.storage.sync.set({ currentMode: 'default' });
        await chrome.storage.local.set({ feedMode: 'extension' });
        
        // Update UI
        this.elements.moodSelect.value = 'default';
        this.updateUI();
        this.updateToggleButtonText('extension');
        
        // Tell content script to show extension feed
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0] && tabs[0].url && tabs[0].url.includes('youtube.com')) {
          await chrome.tabs.sendMessage(tabs[0].id, { type: 'SHOW_EXTENSION_FEED' });
        }
        
        this.showStatus('Switched to Extension Feed! 🔄', 'success');
      } else {
        // Switch to original YouTube feed
        await chrome.storage.sync.set({ currentMode: 'no-mode' });
        await chrome.storage.local.set({ feedMode: 'original' });
        
        // Update UI
        this.elements.moodSelect.value = 'no-mode';
        this.updateUI();
        this.updateToggleButtonText('original');
        
        // Tell content script to restore original YouTube
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0] && tabs[0].url && tabs[0].url.includes('youtube.com')) {
          await chrome.tabs.sendMessage(tabs[0].id, { type: 'RESTORE_ORIGINAL' });
        }
        
        this.showStatus('Switched to Original YouTube Feed! 🏠', 'success');
      }
      
      setTimeout(() => window.close(), 2000);
      
    } catch (error) {
      console.error('Error toggling feed:', error);
      this.showStatus('Error switching feed', 'error');
    } finally {
      this.setLoadingState(this.elements.toggleFeedBtn, false);
    }
  }

  async handleOpenOptions() {
    this.showStatus('API key is configured in background.js', 'info');
  }

  // Mood System Methods
  async handleModeChange() {
    const selectedMode = this.elements.moodSelect.value;
    this.updateUI();
    
    // Save mode to both sync and local storage for persistence
    await chrome.storage.sync.set({ currentMode: selectedMode });
    await chrome.storage.local.set({ currentMode: selectedMode });
    
    if (selectedMode === 'no-mode') {
      this.handleNoMode();
    } else if (selectedMode === 'custom') {
      // Show custom topics section
      this.elements.customTopicsSection.style.display = 'block';
    } else {
      // It's a mood ID, load that mood
      this.loadMood(selectedMode);
    }
  }

  async handleNoMode() {
    try {
      await chrome.storage.sync.set({ currentMode: 'no-mode' });
      await chrome.storage.local.set({ 
        currentMode: 'no-mode',
        feedMode: 'original'
      });
      
      // Tell content script to restore original YouTube
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs[0] && tabs[0].url && tabs[0].url.includes('youtube.com')) {
        await chrome.tabs.sendMessage(tabs[0].id, { type: 'RESTORE_ORIGINAL' });
      }
      
      this.showStatus('Switched to original YouTube feed', 'success');
      setTimeout(() => window.close(), 1500);
    } catch (error) {
      console.error('Error switching to no mode:', error);
    }
  }

  async loadMood(moodId) {
    const mood = this.currentMoods[moodId];
    if (mood) {
      // Set the topics for custom mode display
      this.elements.topicsInput.value = mood.topics;
      
      // Save mood selection and trigger refresh
      await chrome.storage.sync.set({ 
        currentMode: moodId,
        topics: mood.topics
      });
      await chrome.storage.local.set({ currentMode: moodId });
      
      // Tell content script to refresh with new mood
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs[0] && tabs[0].url && tabs[0].url.includes('youtube.com')) {
        await chrome.tabs.sendMessage(tabs[0].id, { type: 'REFRESH_FEED' });
      }
      
      this.showStatus(`Switched to ${mood.name}`, 'success');
      setTimeout(() => window.close(), 1500);
    }
  }

  updateToggleButtonText(feedMode) {
    if (feedMode === 'original') {
      this.elements.toggleFeedBtn.textContent = '🔄 Back to Extension Feed';
      this.elements.toggleFeedBtn.className = 'btn btn-primary';
    } else {
      this.elements.toggleFeedBtn.textContent = '🏠 Switch to Original Feed';
      this.elements.toggleFeedBtn.className = 'btn btn-warning';
    }
  }

  updateUI() {
    const selectedMode = this.elements.moodSelect.value;
    
    if (selectedMode === 'no-mode') {
      this.elements.customTopicsSection.style.display = 'none';
    } else if (selectedMode === 'custom') {
      this.elements.customTopicsSection.style.display = 'block';
    } else {
      this.elements.customTopicsSection.style.display = 'none';
    }
  }

  updateMoodSelect() {
    // Clear existing mood options (keep no-mode, default, and custom)
    const options = this.elements.moodSelect.querySelectorAll('option');
    options.forEach(option => {
      if (option.value !== 'no-mode' && option.value !== 'default' && option.value !== 'custom') {
        option.remove();
      }
    });
    
    // Add mood options (but skip default since it's already in HTML)
    Object.values(this.currentMoods).forEach(mood => {
      if (mood.id !== 'default') { // Skip default since it's built-in
        const option = document.createElement('option');
        option.value = mood.id;
        option.textContent = `💭 ${mood.name}`;
        this.elements.moodSelect.appendChild(option);
      }
    });
  }

  updateMoodsList() {
    this.elements.moodsList.innerHTML = '';
    
    Object.values(this.currentMoods).forEach(mood => {
      // Skip default mood as it's built-in and not editable
      if (mood.id === 'default') return;
      
      const moodElement = document.createElement('div');
      moodElement.className = 'mood-item';
      moodElement.innerHTML = `
        <div class="mood-info">
          <div class="mood-name">${mood.name}</div>
          <div class="mood-topics">${mood.topics}</div>
        </div>
        <div class="mood-actions">
          <button class="mood-btn select" data-mood-id="${mood.id}">Select</button>
          <button class="mood-btn edit" data-mood-id="${mood.id}">Edit</button>
          <button class="mood-btn delete" data-mood-id="${mood.id}">Delete</button>
        </div>
      `;
      
      // Add event listeners
      moodElement.querySelector('.select').addEventListener('click', () => this.selectMood(mood.id));
      moodElement.querySelector('.edit').addEventListener('click', () => this.editMood(mood.id));
      moodElement.querySelector('.delete').addEventListener('click', () => this.deleteMood(mood.id));
      
      this.elements.moodsList.appendChild(moodElement);
    });
  }

  selectMood(moodId) {
    this.elements.moodSelect.value = moodId;
    this.handleModeChange();
  }

  editMood(moodId) {
    const mood = this.currentMoods[moodId];
    if (mood) {
      this.editingMoodId = moodId;
      this.elements.moodNameInput.value = mood.name;
      this.elements.moodTopicsInput.value = mood.topics;
      this.showMoodForm();
    }
  }

  async deleteMood(moodId) {
    if (confirm('Delete this mood?')) {
      delete this.currentMoods[moodId];
      await chrome.storage.sync.set({ moods: this.currentMoods });
      this.updateMoodsList();
      this.updateMoodSelect();
      this.showStatus('Mood deleted', 'success');
    }
  }

  showMoodForm() {
    this.elements.moodForm.style.display = 'block';
  }

  hideMoodForm() {
    this.elements.moodForm.style.display = 'none';
    this.elements.moodNameInput.value = '';
    this.elements.moodTopicsInput.value = '';
    this.editingMoodId = null;
  }

  async handleSaveMood() {
    const name = this.elements.moodNameInput.value.trim();
    const topics = this.elements.moodTopicsInput.value.trim();
    
    if (!name || !topics) {
      this.showStatus('Please enter mood name and topics', 'error');
      return;
    }
    
    const moodId = this.editingMoodId || name.toLowerCase().replace(/\s+/g, '-');
    
    this.currentMoods[moodId] = {
      id: moodId,
      name: name,
      topics: topics
    };
    
    await chrome.storage.sync.set({ moods: this.currentMoods });
    
    this.updateMoodsList();
    this.updateMoodSelect();
    this.hideMoodForm();
    
    this.showStatus(this.editingMoodId ? 'Mood updated!' : 'Mood created!', 'success');
  }
  

  
  showStatus(message, type = 'success') {
    this.elements.statusMessage.textContent = message;
    this.elements.statusMessage.className = `status-message show ${type}`;
    
    // Auto-hide success messages
    if (type === 'success') {
      setTimeout(() => {
        this.hideStatus();
      }, 3000);
    }
  }
  
  hideStatus() {
    this.elements.statusMessage.classList.remove('show');
    setTimeout(() => {
      this.elements.statusMessage.textContent = '';
      this.elements.statusMessage.className = 'status-message';
    }, 300);
  }
  
  setLoadingState(button, isLoading) {
    if (isLoading) {
      button.disabled = true;
      button.classList.add('loading');
    } else {
      button.disabled = false;
      button.classList.remove('loading');
    }
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PopupManager();
});
