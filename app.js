/**
 * SHIELD - Core Application Logic
 * Main JavaScript file handling common functionality across all pages
 */

// DOM Elements
let themeToggle;
let currentTheme = 'light-theme';

// Application State
const appState = {
    isOnline: navigator.onLine,
    location: null,
    locationError: null,
    emergencyContacts: [],
    sosLogs: []
};

/**
 * Initialize the application
 */
function initApp() {
    // Initialize DOM references
    themeToggle = document.getElementById('themeToggle');

    // Load saved theme
    loadTheme();

    // Initialize event listeners
    initEventListeners();

    // Load application data
    loadAppData();

    // Initialize location services
    initLocationServices();

    // Update UI based on loaded data
    updateUI();

    // Set up offline/online detection
    setupNetworkDetection();

    console.log('SHIELD App initialized successfully');
}

/**
 * Initialize event listeners
 */
function initEventListeners() {
    // Theme toggle
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }

    // Network status listeners
    window.addEventListener('online', handleNetworkStatus);
    window.addEventListener('offline', handleNetworkStatus);

    // Before unload - save data
    window.addEventListener('beforeunload', saveAppData);

    // Page visibility change
    document.addEventListener('visibilitychange', handleVisibilityChange);
}

/**
 * Load saved theme from localStorage
 */
function loadTheme() {
    const savedTheme = localStorage.getItem('shield_theme');
    if (savedTheme) {
        currentTheme = savedTheme;
        document.body.className = savedTheme;
    }

    // Update theme toggle icon
    updateThemeIcon();
}

/**
 * Toggle between light and dark themes
 */
function toggleTheme() {
    if (currentTheme === 'light-theme') {
        currentTheme = 'dark-theme';
    } else {
        currentTheme = 'light-theme';
    }

    // Apply theme
    document.body.className = currentTheme;

    // Save preference
    localStorage.setItem('shield_theme', currentTheme);

    // Update icon
    updateThemeIcon();

    // Dispatch custom event for theme change
    document.dispatchEvent(new CustomEvent('themeChanged', {
        detail: { theme: currentTheme }
    }));
}

/**
 * Update theme toggle icon based on current theme
 */
function updateThemeIcon() {
    if (!themeToggle) return;

    const icon = themeToggle.querySelector('i');
    if (currentTheme === 'light-theme') {
        icon.className = 'fas fa-moon';
        icon.setAttribute('title', 'Switch to dark mode');
    } else {
        icon.className = 'fas fa-sun';
        icon.setAttribute('title', 'Switch to light mode');
    }
}

/**
 * Load application data from localStorage
 */
function loadAppData() {
    try {
        // Load emergency contacts
        const contacts = localStorage.getItem('shield_emergency_contacts');
        if (contacts) {
            appState.emergencyContacts = JSON.parse(contacts);
        }

        // Load SOS logs
        const logs = localStorage.getItem('shield_sos_logs');
        if (logs) {
            appState.sosLogs = JSON.parse(logs);
        }

        // Load location if saved
        const savedLocation = localStorage.getItem('shield_last_location');
        if (savedLocation) {
            appState.location = JSON.parse(savedLocation);
        }

        console.log('App data loaded successfully');
    } catch (error) {
        console.error('Error loading app data:', error);
        // Initialize with empty arrays if error occurs
        appState.emergencyContacts = [];
        appState.sosLogs = [];
    }
}

/**
 * Save application data to localStorage
 */
function saveAppData() {
    try {
        localStorage.setItem('shield_emergency_contacts',
            JSON.stringify(appState.emergencyContacts));
        localStorage.setItem('shield_sos_logs',
            JSON.stringify(appState.sosLogs));

        if (appState.location) {
            localStorage.setItem('shield_last_location',
                JSON.stringify(appState.location));
        }

        console.log('App data saved successfully');
    } catch (error) {
        console.error('Error saving app data:', error);
    }
}

/**
 * Initialize location services
 */
function initLocationServices() {
    // Check if geolocation is available
    if (!navigator.geolocation) {
        console.warn('Geolocation is not supported by this browser');
        appState.locationError = 'Geolocation not supported';
        return;
    }

    // Try to get cached position first
    getCachedLocation();

    // Then request fresh position
    requestLocation();
}

/**
 * Get cached location from localStorage
 */
function getCachedLocation() {
    const cached = localStorage.getItem('shield_cached_location');
    if (cached) {
        try {
            const location = JSON.parse(cached);
            if (location.timestamp && Date.now() - location.timestamp < 3600000) { // 1 hour
                appState.location = location;
                updateLocationDisplay(location);
            }
        } catch (error) {
            console.error('Error parsing cached location:', error);
        }
    }
}

/**
 * Request current location from browser
 */
function requestLocation() {
    if (!navigator.geolocation) return;

    const options = {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
    };

    navigator.geolocation.getCurrentPosition(
        handleLocationSuccess,
        handleLocationError,
        options
    );
}

/**
 * Handle successful location retrieval
 */
function handleLocationSuccess(position) {
    const location = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: Date.now()
    };

    appState.location = location;
    appState.locationError = null;

    // Cache the location
    localStorage.setItem('shield_cached_location', JSON.stringify(location));

    // Update display
    updateLocationDisplay(location);

    // Dispatch location updated event
    document.dispatchEvent(new CustomEvent('locationUpdated', {
        detail: { location }
    }));

    console.log('Location updated:', location);
}

/**
 * Handle location error
 */
function handleLocationError(error) {
    console.error('Geolocation error:', error);

    appState.locationError = error.message;

    // Update display with error
    updateLocationDisplay(null, error.message);
}

/**
 * Update location display on the page
 */
function updateLocationDisplay(location, error = null) {
    const locationElement = document.getElementById('currentLocation');
    const locationStatus = document.getElementById('locationStatus');

    if (!locationElement) return;

    if (error) {
        locationElement.textContent = `Error: ${error}`;
        locationElement.style.color = '#ff416c';

        if (locationStatus) {
            locationStatus.className = 'status-btn offline';
            locationStatus.querySelector('span').textContent = 'GPS Error';
        }
    } else if (location) {
        // Format coordinates
        const lat = location.latitude.toFixed(6);
        const lng = location.longitude.toFixed(6);
        locationElement.textContent = `${lat}, ${lng}`;
        locationElement.style.color = '';

        if (locationStatus) {
            locationStatus.className = 'status-btn online';
            locationStatus.querySelector('span').textContent = 'GPS Active';
        }

        // Try to get address from coordinates
        reverseGeocode(location.latitude, location.longitude)
            .then(address => {
                if (address) {
                    locationElement.textContent = address;
                }
            })
            .catch(() => {
                // Keep coordinates if reverse geocoding fails
            });
    } else {
        locationElement.textContent = 'Location not available';
        locationElement.style.color = '#f7971e';

        if (locationStatus) {
            locationStatus.className = 'status-btn warning';
            locationStatus.querySelector('span').textContent = 'GPS Inactive';
        }
    }
}

/**
 * Simple reverse geocoding (simulated for offline demo)
 * In a real application, this would use a geocoding service
 */
async function reverseGeocode(latitude, longitude) {
    // This is a simulation - in a real app, you would use:
    // 1. A geocoding API when online
    // 2. An offline geocoding library
    // 3. Store common locations locally

    // For demo purposes, return formatted coordinates
    return `Lat: ${latitude.toFixed(6)}, Lng: ${longitude.toFixed(6)}`;
}

/**
 * Setup network detection
 */
function setupNetworkDetection() {
    const statusElement = document.getElementById('networkStatus');
    if (statusElement) {
        updateNetworkStatus();
    }
}

/**
 * Handle network status changes
 */
function handleNetworkStatus() {
    appState.isOnline = navigator.onLine;
    updateNetworkStatus();
}

/**
 * Update network status display
 */
function updateNetworkStatus() {
    const statusElement = document.getElementById('networkStatus');
    if (!statusElement) return;

    if (appState.isOnline) {
        statusElement.textContent = 'Online';
        statusElement.style.color = '#38ef7d';
    } else {
        statusElement.textContent = 'Offline';
        statusElement.style.color = '#ff416c';
    }
}

/**
 * Handle page visibility change
 */
function handleVisibilityChange() {
    if (!document.hidden) {
        // Page became visible, refresh location
        requestLocation();
        updateUI();
    }
}

/**
 * Update UI based on current state
 */
function updateUI() {
    // Update contacts count if element exists
    const contactsCountElement = document.getElementById('contactsCount');
    if (contactsCountElement) {
        contactsCountElement.textContent = appState.emergencyContacts.length;
    }

    // Update last SOS time if element exists
    const lastSOSTimeElement = document.getElementById('lastSOSTime');
    if (lastSOSTimeElement && appState.sosLogs.length > 0) {
        const lastLog = appState.sosLogs[appState.sosLogs.length - 1];
        const time = new Date(lastLog.timestamp);
        lastSOSTimeElement.textContent = time.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    // Update emergency button state based on contacts
    const sosButton = document.getElementById('sosButton');
    if (sosButton) {
        if (appState.emergencyContacts.length === 0) {
            sosButton.disabled = true;
            sosButton.title = 'Add at least one emergency contact to enable SOS';
            sosButton.style.opacity = '0.7';
            sosButton.style.cursor = 'not-allowed';
        } else {
            sosButton.disabled = false;
            sosButton.title = 'Press and hold for 3 seconds to trigger SOS';
            sosButton.style.opacity = '1';
            sosButton.style.cursor = 'pointer';
        }
    }
}

/**
 * Format date for display
 */
function formatDate(date) {
    return new Date(date).toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

/**
 * Format time ago for display
 */
function formatTimeAgo(date) {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);

    let interval = Math.floor(seconds / 31536000);
    if (interval >= 1) {
        return interval + ' year' + (interval === 1 ? '' : 's') + ' ago';
    }

    interval = Math.floor(seconds / 2592000);
    if (interval >= 1) {
        return interval + ' month' + (interval === 1 ? '' : 's') + ' ago';
    }

    interval = Math.floor(seconds / 86400);
    if (interval >= 1) {
        return interval + ' day' + (interval === 1 ? '' : 's') + ' ago';
    }

    interval = Math.floor(seconds / 3600);
    if (interval >= 1) {
        return interval + ' hour' + (interval === 1 ? '' : 's') + ' ago';
    }

    interval = Math.floor(seconds / 60);
    if (interval >= 1) {
        return interval + ' minute' + (interval === 1 ? '' : 's') + ' ago';
    }

    return Math.floor(seconds) + ' second' + (seconds === 1 ? '' : 's') + ' ago';
}

/**
 * Show notification message
 */
function showNotification(message, type = 'info') {
    // Check if notification container exists
    let container = document.getElementById('notificationContainer');

    if (!container) {
        container = document.createElement('div');
        container.id = 'notificationContainer';
        container.style.position = 'fixed';
        container.style.top = '20px';
        container.style.right = '20px';
        container.style.zIndex = '1000';
        document.body.appendChild(container);
    }

    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.style.padding = '15px 20px';
    notification.style.marginBottom = '10px';
    notification.style.borderRadius = '8px';
    notification.style.background = type === 'error' ?
        'linear-gradient(135deg, #ff416c 0%, #ff4b2b 100%)' :
        type === 'success' ?
            'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)' :
            'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
    notification.style.color = 'white';
    notification.style.boxShadow = '0 4px 15px rgba(0, 0, 0, 0.2)';
    notification.style.transform = 'translateX(100%)';
    notification.style.transition = 'transform 0.3s ease';

    notification.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px;">
            <i class="fas ${type === 'error' ? 'fa-exclamation-circle' :
            type === 'success' ? 'fa-check-circle' :
                'fa-info-circle'
        }"></i>
            <span>${message}</span>
        </div>
    `;

    container.appendChild(notification);

    // Animate in
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 10);

    // Auto remove after 5 seconds
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 5000);
}

/**
 * Validate phone number
 */
function validatePhoneNumber(phone) {
    const cleaned = phone.replace(/\D/g, '');
    return cleaned.length === 10;
}

/**
 * Play sound
 */
function playSound(soundId) {
    const sound = document.getElementById(soundId);
    if (sound) {
        sound.currentTime = 0;
        sound.play().catch(e => console.log('Audio play failed:', e));
    }
}

/**
 * Vibrate device (if supported)
 */
function vibrate(pattern = [200, 100, 200]) {
    if (navigator.vibrate) {
        navigator.vibrate(pattern);
    }
}

/**
 * Export data to file
 */
function exportData(data, filename, type = 'application/json') {
    const blob = new Blob([data], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

/**
 * Import data from file
 */
function importData(file, callback) {
    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const data = JSON.parse(e.target.result);
            callback(null, data);
        } catch (error) {
            callback(error, null);
        }
    };
    reader.onerror = function () {
        callback(new Error('Failed to read file'), null);
    };
    reader.readAsText(file);
}

/**
 * Check if app has required data to function
 */
function checkAppRequirements() {
    const requirements = {
        contacts: appState.emergencyContacts.length > 0,
        location: appState.location !== null,
        permissions: true // Add actual permission checks here
    };

    return requirements;
}

/**
 * Get app statistics
 */
function getAppStats() {
    return {
        totalContacts: appState.emergencyContacts.length,
        totalSOSTriggers: appState.sosLogs.length,
        lastSOS: appState.sosLogs.length > 0 ?
            appState.sosLogs[appState.sosLogs.length - 1].timestamp : null,
        appVersion: '1.0.0',
        lastUpdated: new Date().toISOString()
    };
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);

// Export appState for other modules
window.appState = appState;
window.appUtils = {
    formatDate,
    formatTimeAgo,
    showNotification,
    validatePhoneNumber,
    playSound,
    vibrate,
    exportData,
    importData,
    checkAppRequirements,
    getAppStats
};