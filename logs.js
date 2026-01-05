/**
 * SHIELD - SOS Logs Management
 * Handles emergency trigger logs and history
 */

// DOM Elements
let logsList;
let logTemplate;
let clearLogsButton;
let timeFilter;
let exportLogsButton;
let exportPDFButton;
let exportCSVButton;
let exportTextButton;
let mapPreview;
let closeMapButton;

// Logs State
const logsState = {
    filteredLogs: [],
    currentFilter: 'all',
    selectedLog: null
};

/**
 * Initialize logs functionality
 */
function initLogs() {
    // Get DOM elements
    logsList = document.getElementById('logsList');
    logTemplate = document.getElementById('logTemplate');
    clearLogsButton = document.getElementById('clearLogs');
    timeFilter = document.getElementById('timeFilter');
    exportLogsButton = document.getElementById('exportLogs');
    exportPDFButton = document.getElementById('exportPDF');
    exportCSVButton = document.getElementById('exportCSV');
    exportTextButton = document.getElementById('exportText');
    mapPreview = document.getElementById('mapPreview');
    closeMapButton = document.getElementById('closeMap');

    // Initialize event listeners
    initLogsEventListeners();

    // Load and display logs
    loadLogs();

    // Update statistics
    updateStatistics();

    console.log('Logs module initialized');
}

/**
 * Initialize logs event listeners
 */
function initLogsEventListeners() {
    // Clear logs button
    if (clearLogsButton) {
        clearLogsButton.addEventListener('click', clearAllLogs);
    }

    // Time filter
    if (timeFilter) {
        timeFilter.addEventListener('change', handleTimeFilter);
    }

    // Export buttons
    if (exportLogsButton) {
        exportLogsButton.addEventListener('click', exportLogs);
    }

    if (exportPDFButton) {
        exportPDFButton.addEventListener('click', () => exportLogs('pdf'));
    }

    if (exportCSVButton) {
        exportCSVButton.addEventListener('click', () => exportLogs('csv'));
    }

    if (exportTextButton) {
        exportTextButton.addEventListener('click', () => exportLogs('text'));
    }

    // Map preview
    if (closeMapButton) {
        closeMapButton.addEventListener('click', closeMapPreview);
    }

    // Logs list events (delegated)
    if (logsList) {
        logsList.addEventListener('click', handleLogActions);
    }

    // Listen for new SOS triggers
    document.addEventListener('sosTriggered', handleNewSOSTrigger);
}

/**
 * Load and display logs
 */
function loadLogs() {
    if (!logsList) return;

    // Apply current filter
    applyFilter();

    // Clear current list
    logsList.innerHTML = '';

    if (logsState.filteredLogs.length === 0) {
        // Show empty state
        const emptyState = createEmptyLogsState();
        logsList.appendChild(emptyState);
        return;
    }

    // Sort logs by timestamp (newest first)
    const sortedLogs = [...logsState.filteredLogs].sort((a, b) =>
        b.timestamp - a.timestamp
    );

    // Create log cards
    sortedLogs.forEach(log => {
        const logCard = createLogCard(log);
        logsList.appendChild(logCard);
    });
}

/**
 * Create empty logs state element
 */
function createEmptyLogsState() {
    const emptyDiv = document.createElement('div');
    emptyDiv.className = 'empty-state glass';
    emptyDiv.innerHTML = `
        <i class="fas fa-clipboard-list"></i>
        <h3>No SOS Triggers Yet</h3>
        <p>Your SOS trigger history will appear here</p>
        <p class="info-text">Each emergency trigger creates a detailed log with timestamp and location</p>
    `;
    return emptyDiv;
}

/**
 * Create log card element
 */
function createLogCard(log) {
    if (!logTemplate) return document.createElement('div');

    // Clone template
    const template = logTemplate.content.cloneNode(true);
    const card = template.querySelector('.log-card');

    // Set data attributes
    card.dataset.id = log.id;
    card.dataset.latitude = log.location?.latitude || '';
    card.dataset.longitude = log.location?.longitude || '';

    // Populate with log data

    // Time
    const timeElement = card.querySelector('.log-time');
    timeElement.textContent = formatLogTime(log.timestamp);

    // Location
    const locationElement = card.querySelector('.log-location');
    if (log.location) {
        locationElement.textContent = getLocationDescription(log.location);
    } else {
        locationElement.textContent = 'Location not available';
        locationElement.style.opacity = '0.7';
    }

    // Coordinates
    const coordinatesElement = card.querySelector('.log-coordinates');
    if (log.location) {
        coordinatesElement.textContent =
            `Lat: ${log.location.latitude.toFixed(6)}, Lng: ${log.location.longitude.toFixed(6)}`;
    } else {
        coordinatesElement.textContent = 'No coordinates';
        coordinatesElement.style.opacity = '0.7';
    }

    // Contacts notified
    const contactsElement = card.querySelector('.log-contacts');
    if (log.contactsNotified && log.contactsNotified.length > 0) {
        contactsElement.textContent = log.contactsNotified.join(', ');
    } else {
        contactsElement.textContent = 'No contacts notified';
        contactsElement.style.opacity = '0.7';
    }

    // View map button
    const viewMapButton = card.querySelector('.view-map-btn');
    viewMapButton.dataset.id = log.id;

    // Share button
    const shareButton = card.querySelector('.share-btn');
    shareButton.dataset.id = log.id;

    return card;
}

/**
 * Apply current filter to logs
 */
function applyFilter() {
    const filter = logsState.currentFilter;
    let filtered = [...appState.sosLogs];

    const now = Date.now();

    switch (filter) {
        case 'today':
            const startOfToday = new Date();
            startOfToday.setHours(0, 0, 0, 0);
            filtered = filtered.filter(log => log.timestamp >= startOfToday.getTime());
            break;

        case 'week':
            const startOfWeek = new Date(now - 7 * 24 * 60 * 60 * 1000);
            filtered = filtered.filter(log => log.timestamp >= startOfWeek.getTime());
            break;

        case 'month':
            const startOfMonth = new Date(now - 30 * 24 * 60 * 60 * 1000);
            filtered = filtered.filter(log => log.timestamp >= startOfMonth.getTime());
            break;

        case 'all':
        default:
            // No filtering needed
            break;
    }

    logsState.filteredLogs = filtered;
}

/**
 * Handle time filter change
 */
function handleTimeFilter(e) {
    logsState.currentFilter = e.target.value;
    loadLogs();
    updateStatistics();
}

/**
 * Handle new SOS trigger
 */
function handleNewSOSTrigger(e) {
    // Reload logs to show new entry
    loadLogs();
    updateStatistics();
}

/**
 * Handle log actions (view map, share)
 */
function handleLogActions(e) {
    const target = e.target;
    const button = target.closest('button');

    if (!button) return;

    const card = button.closest('.log-card');
    if (!card) return;

    const logId = card.dataset.id;

    if (button.classList.contains('view-map-btn')) {
        // Show map preview
        showMapPreview(card);
    } else if (button.classList.contains('share-btn')) {
        // Share log details
        shareLogDetails(logId);
    }
}

/**
 * Show map preview for log location
 */
function showMapPreview(card) {
    if (!mapPreview) return;

    const lat = parseFloat(card.dataset.latitude);
    const lng = parseFloat(card.dataset.longitude);

    if (isNaN(lat) || isNaN(lng)) {
        appUtils.showNotification('Location data not available for this log', 'error');
        return;
    }

    // Store selected log
    logsState.selectedLog = {
        latitude: lat,
        longitude: lng
    };

    // Update map display
    updateMapDisplay(lat, lng);

    // Show map preview
    mapPreview.classList.remove('hidden');

    // Prevent background scrolling
    document.body.style.overflow = 'hidden';
}

/**
 * Update map display with coordinates
 */
function updateMapDisplay(latitude, longitude) {
    const coordsElement = document.getElementById('mapCoords');
    const addressElement = document.getElementById('mapAddress');

    if (coordsElement) {
        coordsElement.textContent = `Lat: ${latitude.toFixed(6)}, Lng: ${longitude.toFixed(6)}`;
    }

    if (addressElement) {
        // Try to get address description
        getLocationDescription({ latitude, longitude }).then(description => {
            addressElement.textContent = description;
        }).catch(() => {
            addressElement.textContent = 'Address not available';
        });
    }

    // Update simple map visualization
    updateSimpleMap(latitude, longitude);
}

/**
 * Update simple map visualization
 */
function updateSimpleMap(latitude, longitude) {
    const mapGrid = document.querySelector('.map-grid');
    if (!mapGrid) return;

    // Clear existing grid
    mapGrid.innerHTML = '';

    // Create 10x10 grid for simple visualization
    for (let i = 0; i < 100; i++) {
        const cell = document.createElement('div');
        cell.style.width = '10%';
        cell.style.height = '10%';
        cell.style.backgroundColor = i % 2 === 0 ?
            'rgba(255, 255, 255, 0.05)' :
            'rgba(255, 255, 255, 0.02)';
        mapGrid.appendChild(cell);
    }

    // Position marker based on coordinates (simplified)
    const marker = document.querySelector('.map-marker');
    if (marker) {
        // Normalize coordinates to grid position (simplified for demo)
        const x = ((longitude + 180) / 360) * 90 + 5;
        const y = ((90 - latitude) / 180) * 90 + 5;

        marker.style.position = 'absolute';
        marker.style.left = `${x}%`;
        marker.style.top = `${y}%`;
        marker.style.transform = 'translate(-50%, -50%)';
        marker.style.color = '#ff416c';
        marker.style.fontSize = '24px';
        marker.style.textShadow = '0 2px 10px rgba(0, 0, 0, 0.3)';
        marker.style.zIndex = '10';
    }
}

/**
 * Close map preview
 */
function closeMapPreview() {
    if (!mapPreview) return;

    mapPreview.classList.add('hidden');
    document.body.style.overflow = '';
    logsState.selectedLog = null;
}

/**
 * Share log details
 */
function shareLogDetails(logId) {
    const log = appState.sosLogs.find(l => l.id === logId);
    if (!log) return;

    const shareData = {
        title: 'SHIELD Emergency Alert Log',
        text: createShareText(log),
        url: window.location.href
    };

    // Check if Web Share API is available
    if (navigator.share && navigator.canShare(shareData)) {
        navigator.share(shareData)
            .then(() => {
                appUtils.showNotification('Log shared successfully', 'success');
            })
            .catch(error => {
                console.log('Sharing cancelled or failed:', error);
                fallbackShare(shareData.text);
            });
    } else {
        // Fallback to copying to clipboard
        fallbackShare(shareData.text);
    }
}

/**
 * Create share text for log
 */
function createShareText(log) {
    const time = new Date(log.timestamp).toLocaleString();
    let text = `SHIELD Emergency Alert\n`;
    text += `Time: ${time}\n`;

    if (log.location) {
        text += `Location: ${getLocationDescription(log.location)}\n`;
        text += `Coordinates: ${log.location.latitude.toFixed(6)}, ${log.location.longitude.toFixed(6)}\n`;
    }

    if (log.contactsNotified && log.contactsNotified.length > 0) {
        text += `Contacts Notified: ${log.contactsNotified.join(', ')}\n`;
    }

    text += `\nShared from SHIELD Women Safety App`;

    return text;
}

/**
 * Fallback share method (copy to clipboard)
 */
function fallbackShare(text) {
    // Copy to clipboard
    navigator.clipboard.writeText(text)
        .then(() => {
            appUtils.showNotification('Log details copied to clipboard', 'success');
        })
        .catch(err => {
            console.error('Failed to copy:', err);
            appUtils.showNotification('Failed to share log details', 'error');
        });
}

/**
 * Clear all logs
 */
function clearAllLogs() {
    if (appState.sosLogs.length === 0) {
        appUtils.showNotification('No logs to clear', 'info');
        return;
    }

    if (confirm('Are you sure you want to clear all SOS logs? This action cannot be undone.')) {
        appState.sosLogs = [];
        saveLogs();
        loadLogs();
        updateStatistics();
        appUtils.showNotification('All logs cleared successfully', 'success');

        // Dispatch event for other modules
        document.dispatchEvent(new CustomEvent('logsCleared'));
    }
}

/**
 * Export logs
 */
function exportLogs(format = 'json') {
    if (appState.sosLogs.length === 0) {
        appUtils.showNotification('No logs to export', 'info');
        return;
    }

    let data;
    let filename;
    let mimeType;

    switch (format) {
        case 'csv':
            data = convertLogsToCSV();
            filename = 'shield-logs.csv';
            mimeType = 'text/csv';
            break;

        case 'pdf':
            // For PDF, we'll create a text representation since we can't generate PDF without libraries
            data = convertLogsToText();
            filename = 'shield-logs.pdf.txt';
            mimeType = 'text/plain';
            break;

        case 'text':
            data = convertLogsToText();
            filename = 'shield-logs.txt';
            mimeType = 'text/plain';
            break;

        case 'json':
        default:
            data = JSON.stringify(appState.sosLogs, null, 2);
            filename = 'shield-logs.json';
            mimeType = 'application/json';
            break;
    }

    appUtils.exportData(data, filename, mimeType);
    appUtils.showNotification(`Logs exported as ${format.toUpperCase()}`, 'success');
}

/**
 * Convert logs to CSV format
 */
function convertLogsToCSV() {
    const headers = ['Timestamp', 'Date', 'Time', 'Latitude', 'Longitude', 'Contacts Notified', 'Status'];

    const rows = appState.sosLogs.map(log => {
        const date = new Date(log.timestamp);
        const dateStr = date.toLocaleDateString();
        const timeStr = date.toLocaleTimeString();

        return [
            log.timestamp,
            dateStr,
            timeStr,
            log.location?.latitude || '',
            log.location?.longitude || '',
            log.contactsNotified?.join('; ') || '',
            log.status || 'triggered'
        ];
    });

    // Combine headers and rows
    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    return csvContent;
}

/**
 * Convert logs to text format
 */
function convertLogsToText() {
    let text = 'SHIELD Emergency Logs Report\n';
    text += '===============================\n\n';
    text += `Generated: ${new Date().toLocaleString()}\n`;
    text += `Total Logs: ${appState.sosLogs.length}\n\n`;

    appState.sosLogs.forEach((log, index) => {
        text += `Log #${index + 1}\n`;
        text += `--------\n`;
        text += `Time: ${new Date(log.timestamp).toLocaleString()}\n`;

        if (log.location) {
            text += `Location: ${log.location.latitude.toFixed(6)}, ${log.location.longitude.toFixed(6)}\n`;
        }

        if (log.contactsNotified && log.contactsNotified.length > 0) {
            text += `Contacts: ${log.contactsNotified.join(', ')}\n`;
        }

        text += `Status: ${log.status || 'triggered'}\n\n`;
    });

    return text;
}

/**
 * Save logs to localStorage
 */
function saveLogs() {
    try {
        localStorage.setItem('shield_sos_logs', JSON.stringify(appState.sosLogs));
    } catch (error) {
        console.error('Error saving logs:', error);
        appUtils.showNotification('Error saving logs', 'error');
    }
}

/**
 * Format log time for display
 */
function formatLogTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;

    // If within last 24 hours, show relative time
    if (diff < 24 * 60 * 60 * 1000) {
        return appUtils.formatTimeAgo(date);
    }

    // Otherwise show date and time
    return date.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

/**
 * Get location description
 */
function getLocationDescription(location) {
    if (!location) return 'Location not available';

    // In a real app, you would reverse geocode here
    // For demo, return coordinates
    return `Lat: ${location.latitude.toFixed(6)}, Lng: ${location.longitude.toFixed(6)}`;
}

/**
 * Update statistics display
 */
function updateStatistics() {
    const totalTriggersElement = document.getElementById('totalTriggers');
    const lastTriggerTimeElement = document.getElementById('lastTriggerTime');
    const locationsRecordedElement = document.getElementById('locationsRecorded');

    if (totalTriggersElement) {
        totalTriggersElement.textContent = logsState.filteredLogs.length;
    }

    if (lastTriggerTimeElement) {
        if (logsState.filteredLogs.length > 0) {
            const lastLog = logsState.filteredLogs[logsState.filteredLogs.length - 1];
            lastTriggerTimeElement.textContent = formatLogTime(lastLog.timestamp);
        } else {
            lastTriggerTimeElement.textContent = 'Never';
        }
    }

    if (locationsRecordedElement) {
        const locationsWithCoords = logsState.filteredLogs.filter(log =>
            log.location && log.location.latitude && log.location.longitude
        );
        locationsRecordedElement.textContent = locationsWithCoords.length;
    }
}

/**
 * Get logs statistics
 */
function getLogsStats() {
    const logs = appState.sosLogs;

    const stats = {
        total: logs.length,
        byDay: {},
        byHour: {},
        locationsRecorded: 0,
        recentActivity: []
    };

    // Count by day and hour
    logs.forEach(log => {
        const date = new Date(log.timestamp);
        const day = date.toLocaleDateString();
        const hour = date.getHours();

        stats.byDay[day] = (stats.byDay[day] || 0) + 1;
        stats.byHour[hour] = (stats.byHour[hour] || 0) + 1;

        if (log.location) {
            stats.locationsRecorded++;
        }
    });

    // Get recent activity (last 5 logs)
    const sortedLogs = [...logs].sort((a, b) => b.timestamp - a.timestamp);
    stats.recentActivity = sortedLogs.slice(0, 5);

    return stats;
}

// Initialize logs when DOM is loaded
document.addEventListener('DOMContentLoaded', initLogs);

// Export logs functions for other modules
window.logsModule = {
    loadLogs,
    getLogsStats,
    exportLogs,
    clearAllLogs,
    formatLogTime
};