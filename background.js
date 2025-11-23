// Service Worker for Custom Topic Feed Extension
// Handles YouTube Data API v3 requests to keep API key secure

// SETUP INSTRUCTIONS:
// 1. Get your YouTube Data API v3 key from Google Cloud Console
// 2. Replace 'YOUR_API_KEY' below with your actual API key
// 3. Reload the extension after making changes
//
// How to get API key:
// 1. Go to https://console.cloud.google.com/
// 2. Create a project or select existing one
// 3. Enable YouTube Data API v3
// 4. Create credentials > API Key
// 5. Restrict the key to YouTube Data API v3 and https://www.googleapis.com/*

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'SEARCH_VIDEOS') {
    searchVideos(request, sendResponse);
    return true; // Keep message channel open for async response
  }
});

async function searchVideos(request, sendResponse) {
  try {
    // Use environment API key - replace 'YOUR_API_KEY' with your actual YouTube Data API v3 key
    const apiKey = 'AIzaSyAHlMzS7pmKqvqJAUYlQGCTs2f5nK2tloo';

    if (!apiKey || apiKey === 'YOUR_API_KEY') {
      sendResponse({ error: 'NO_API_KEY', message: 'Please configure API key in background.js' });
      return;
    }

    const { q, maxResults = 30, order = 'relevance', pageToken = '' } = request;

    // First, search for videos
    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('q', q);
    searchUrl.searchParams.set('maxResults', maxResults.toString());
    searchUrl.searchParams.set('order', order);
    searchUrl.searchParams.set('key', apiKey);
    
    if (pageToken) {
      searchUrl.searchParams.set('pageToken', pageToken);
    }

    console.log('Fetching search results for query:', q);
    console.log('Search URL:', searchUrl.toString());
    
    const searchResponse = await fetch(searchUrl.toString());
    console.log('Search response status:', searchResponse.status);
    
    if (!searchResponse.ok) {
      const errorData = await searchResponse.json().catch(() => ({}));
      console.error('Search API error:', errorData);
      
      if (searchResponse.status === 403) {
        sendResponse({ error: 'QUOTA_EXCEEDED', message: 'API quota exceeded or invalid API key' });
      } else if (searchResponse.status === 400) {
        sendResponse({ error: 'INVALID_REQUEST', message: 'Invalid API request' });
      } else {
        sendResponse({ error: 'API_ERROR', message: `API error: ${searchResponse.status}` });
      }
      return;
    }

    const searchData = await searchResponse.json();
    console.log('Search data received:', searchData);
    
    if (!searchData.items || searchData.items.length === 0) {
      console.log('No search results found');
      sendResponse({ items: [], nextPageToken: null });
      return;
    }
    
    console.log('Found', searchData.items.length, 'videos');

    // Extract video IDs
    const videoIds = searchData.items.map(item => item.id.videoId).join(',');

    // Get video statistics and content details
    const videosUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    videosUrl.searchParams.set('part', 'statistics,contentDetails');
    videosUrl.searchParams.set('id', videoIds);
    videosUrl.searchParams.set('key', apiKey);

    console.log('Fetching video details:', videosUrl.toString());

    const videosResponse = await fetch(videosUrl.toString());
    const videosData = await videosResponse.json();

    // Combine search results with video details
    const enrichedItems = searchData.items.map(searchItem => {
      const videoDetails = videosData.items?.find(v => v.id === searchItem.id.videoId);
      
      return {
        id: searchItem.id.videoId,
        snippet: searchItem.snippet,
        statistics: videoDetails?.statistics || {},
        contentDetails: videoDetails?.contentDetails || {}
      };
    });

    console.log('Sending response with', enrichedItems.length, 'enriched items');
    
    sendResponse({
      items: enrichedItems,
      nextPageToken: searchData.nextPageToken || null
    });

  } catch (error) {
    console.error('Error in searchVideos:', error);
    console.error('Error details:', error.message, error.stack);
    sendResponse({ 
      error: 'NETWORK_ERROR', 
      message: 'Network error occurred while fetching videos: ' + error.message 
    });
  }
}

// Helper function to format duration from ISO 8601 format
function formatDuration(duration) {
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

// Helper function to format view count
function formatViewCount(viewCount) {
  if (!viewCount) return '0 views';
  
  const count = parseInt(viewCount);
  if (count < 1000) return `${count} views`;
  if (count < 1000000) return `${(count / 1000).toFixed(1)}K views`;
  if (count < 1000000000) return `${(count / 1000000).toFixed(1)}M views`;
  return `${(count / 1000000000).toFixed(1)}B views`;
}