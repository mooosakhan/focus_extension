// Options Page Script for Custom Topic Feed Extension

class OptionsManager {
  constructor() {
    this.elements = {
      apiKeyInput: document.getElementById('apiKeyInput'),
      toggleApiKey: document.getElementById('toggleApiKey'),
      saveApiKeyBtn: document.getElementById('saveApiKeyBtn'),
      testApiKeyBtn: document.getElementById('testApiKeyBtn'),
      clearApiKeyBtn: document.getElementById('clearApiKeyBtn'),
      apiKeyStatus: document.getElementById('apiKeyStatus'),
      exportSettingsBtn: document.getElementById('exportSettingsBtn'),
      importSettingsBtn: document.getElementById('importSettingsBtn'),
      importFileInput: document.getElementById('importFileInput'),
      settingsStatus: document.getElementById('settingsStatus')
    };
    
    this.init();
  }
  
  async init() {
    await this.loadApiKey();
    this.setupEventListeners();
  }
  
  async loadApiKey() {
    try {
      const result = await chrome.storage.local.get(['apiKey']);
      if (result.apiKey) {
        this.elements.apiKeyInput.value = result.apiKey;
        this.showApiKeyStatus('API key loaded from storage', 'info');
      }
    } catch (error) {
      console.error('Error loading API key:', error);
      this.showApiKeyStatus('Error loading API key from storage', 'error');
    }
  }
  
  setupEventListeners() {
    // API Key toggle visibility
    this.elements.toggleApiKey.addEventListener('click', () => this.toggleApiKeyVisibility());
    
    // API Key buttons
    this.elements.saveApiKeyBtn.addEventListener('click', () => this.handleSaveApiKey());
    this.elements.testApiKeyBtn.addEventListener('click', () => this.handleTestApiKey());
    this.elements.clearApiKeyBtn.addEventListener('click', () => this.handleClearApiKey());
    
    // Settings import/export
    this.elements.exportSettingsBtn.addEventListener('click', () => this.handleExportSettings());
    this.elements.importSettingsBtn.addEventListener('click', () => this.elements.importFileInput.click());
    this.elements.importFileInput.addEventListener('change', (e) => this.handleImportSettings(e));
    
    // Enter key on API key input
    this.elements.apiKeyInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.handleSaveApiKey();
      }
    });
  }
  
  toggleApiKeyVisibility() {
    const input = this.elements.apiKeyInput;
    const button = this.elements.toggleApiKey;
    
    if (input.type === 'password') {
      input.type = 'text';
      button.textContent = '🙈';
      button.title = 'Hide API key';
    } else {
      input.type = 'password';
      button.textContent = '👁️';
      button.title = 'Show API key';
    }
  }
  
  async handleSaveApiKey() {
    const apiKey = this.elements.apiKeyInput.value.trim();
    
    if (!apiKey) {
      this.showApiKeyStatus('Please enter an API key', 'error');
      return;
    }
    
    // Basic API key format validation
    if (apiKey.length < 20 || !apiKey.match(/^[A-Za-z0-9_-]+$/)) {
      this.showApiKeyStatus('API key format appears invalid', 'warning');
    }
    
    try {
      this.setLoadingState(this.elements.saveApiKeyBtn, true);
      
      await chrome.storage.local.set({ apiKey: apiKey });
      this.showApiKeyStatus('API key saved successfully!', 'success');
      
      // Auto-test the API key after saving
      setTimeout(() => {
        this.handleTestApiKey();
      }, 1000);
      
    } catch (error) {
      console.error('Error saving API key:', error);
      this.showApiKeyStatus('Error saving API key', 'error');
    } finally {
      this.setLoadingState(this.elements.saveApiKeyBtn, false);
    }
  }
  
  async handleTestApiKey() {
    const apiKey = this.elements.apiKeyInput.value.trim();
    
    if (!apiKey) {
      this.showApiKeyStatus('Please enter an API key first', 'error');
      return;
    }
    
    try {
      this.setLoadingState(this.elements.testApiKeyBtn, true);
      this.showApiKeyStatus('Testing API key...', 'info');
      
      // Test the API key by making a simple search request
      const response = await chrome.runtime.sendMessage({
        type: 'SEARCH_VIDEOS',
        q: 'test',
        maxResults: 1,
        order: 'relevance'
      });
      
      if (response.error === 'NO_API_KEY') {
        this.showApiKeyStatus('API key not found in storage. Please save it first.', 'error');
      } else if (response.error === 'QUOTA_EXCEEDED') {
        this.showApiKeyStatus('API key is valid but quota exceeded', 'warning');
      } else if (response.error === 'INVALID_REQUEST') {
        this.showApiKeyStatus('API key is invalid or restricted', 'error');
      } else if (response.error) {
        this.showApiKeyStatus(`API error: ${response.message || response.error}`, 'error');
      } else if (response.items) {
        this.showApiKeyStatus('API key is working correctly! ✅', 'success');
      } else {
        this.showApiKeyStatus('Unexpected response from API', 'warning');
      }
      
    } catch (error) {
      console.error('Error testing API key:', error);
      this.showApiKeyStatus('Network error while testing API key', 'error');
    } finally {
      this.setLoadingState(this.elements.testApiKeyBtn, false);
    }
  }
  
  async handleClearApiKey() {
    if (!confirm('Are you sure you want to clear the API key? This will disable the extension functionality.')) {
      return;
    }
    
    try {
      this.setLoadingState(this.elements.clearApiKeyBtn, true);
      
      await chrome.storage.local.remove(['apiKey']);
      this.elements.apiKeyInput.value = '';
      this.showApiKeyStatus('API key cleared successfully', 'success');
      
    } catch (error) {
      console.error('Error clearing API key:', error);
      this.showApiKeyStatus('Error clearing API key', 'error');
    } finally {
      this.setLoadingState(this.elements.clearApiKeyBtn, false);
    }
  }
  
  async handleExportSettings() {
    try {
      this.setLoadingState(this.elements.exportSettingsBtn, true);
      
      // Get all settings (excluding API key for security)
      const syncSettings = await chrome.storage.sync.get(['topics', 'maxResults', 'order']);
      
      const exportData = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        settings: syncSettings
      };
      
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `custom-topic-feed-settings-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      this.showSettingsStatus('Settings exported successfully!', 'success');
      
    } catch (error) {
      console.error('Error exporting settings:', error);
      this.showSettingsStatus('Error exporting settings', 'error');
    } finally {
      this.setLoadingState(this.elements.exportSettingsBtn, false);
    }
  }
  
  async handleImportSettings(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    try {
      this.setLoadingState(this.elements.importSettingsBtn, true);
      
      const text = await file.text();
      const importData = JSON.parse(text);
      
      // Validate import data structure
      if (!importData.settings) {
        throw new Error('Invalid settings file format');
      }
      
      // Import settings
      await chrome.storage.sync.set(importData.settings);
      
      this.showSettingsStatus(`Settings imported successfully! (Exported on ${new Date(importData.exportDate).toLocaleDateString()})`, 'success');
      
      // Clear file input
      event.target.value = '';
      
    } catch (error) {
      console.error('Error importing settings:', error);
      this.showSettingsStatus('Error importing settings: Invalid file format', 'error');
      event.target.value = '';
    } finally {
      this.setLoadingState(this.elements.importSettingsBtn, false);
    }
  }
  
  showApiKeyStatus(message, type = 'success') {
    this.elements.apiKeyStatus.textContent = message;
    this.elements.apiKeyStatus.className = `status-message show ${type}`;
    
    if (type === 'success') {
      setTimeout(() => {
        this.hideApiKeyStatus();
      }, 5000);
    }
  }
  
  hideApiKeyStatus() {
    this.elements.apiKeyStatus.classList.remove('show');
    setTimeout(() => {
      this.elements.apiKeyStatus.textContent = '';
      this.elements.apiKeyStatus.className = 'status-message';
    }, 300);
  }
  
  showSettingsStatus(message, type = 'success') {
    this.elements.settingsStatus.textContent = message;
    this.elements.settingsStatus.className = `status-message show ${type}`;
    
    if (type === 'success') {
      setTimeout(() => {
        this.hideSettingsStatus();
      }, 5000);
    }
  }
  
  hideSettingsStatus() {
    this.elements.settingsStatus.classList.remove('show');
    setTimeout(() => {
      this.elements.settingsStatus.textContent = '';
      this.elements.settingsStatus.className = 'status-message';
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

// Initialize options page when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new OptionsManager();
});