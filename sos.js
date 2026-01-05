/**
 * SHIELD - SOS Emergency Logic
 * Handles SOS button functionality and emergency alerts
 */

// DOM Elements
let sosButton;
let confirmationModal;
let cancelSOSButton;
let confirmSOSButton;
let refreshLocationButton;
let sosAlertSound;

// SOS State
const sosState = {
    isTriggering: false,
    holdTimer: null,
    holdDuration: 3000, // 3 seconds
    lastTrigger: null,
    alertActive: false
};

/**
 * Initialize SOS functionality
 */
function initSOS() {
    // Get DOM elements
    sosButton = document.getElementById('sosButton');
    confirmationModal = document.getElementById('confirmationModal');
    cancelSOSButton = document.getElementById('cancelSOS');
    confirmSOSButton = document.getElementById('confirmSOS');
    refreshLocationButton = document.getElementById('refreshLocation');
    sosAlertSound = document.getElementById('sosAlertSound');

    // Initialize event listeners
    initSOSEventListeners();

    console.log('SOS module initialized');
}

/**
 * Initialize SOS event listeners
 */
function initSOSEventListeners() {
    // SOS Button Events
    if (sosButton) {
        sosButton.addEventListener('mousedown', startSOSHolding);
        sosButton.addEventListener('touchstart', startSOSHolding);
        sosButton.addEventListener('mouseup', stopSOSHolding);
        sosButton.addEventListener('touchend', stopSOSHolding);
        sosButton.addEventListener('mouseleave', stopSOSHolding);
        sosButton.addEventListener('click', handleSOSClick);
    }

    // Confirmation Modal Events
    if (cancelSOSButton) {
        cancelSOSButton.addEventListener('click', hideConfirmation);
    }

    if (confirmSOSButton) {
        confirmSOSButton.addEventListener('click', confirmSOSTrigger);
    }

    // Refresh Location Button
    if (refreshLocationButton) {
        refreshLocationButton.addEventListener('click', refreshLocation);
    }

    // Handle keyboard shortcuts
    document.addEventListener('keydown', handleKeyboardShortcuts);
}

/**
 * Start SOS button holding timer
 */
function startSOSHolding(e) {
    e.preventDefault();

    if (sosState.isTriggering || !sosButton || sosButton.disabled) return;

    sosState.isTriggering = true;

    // Start visual feedback
    sosButton.style.transform = 'translate(-50%, -50%) scale(0.95)';
    sosButton.style.boxShadow = '0 5px 20px rgba(255, 65, 108, 0.6)';

    // Start hold timer
    sosState.holdTimer = setTimeout(() => {
        showConfirmation();
    }, sosState.holdDuration);

    // Start pulse animation
    const pulseRings = document.querySelectorAll('.pulse-ring');
    pulseRings.forEach(ring => {
        ring.style.animation = 'none';
        ring.offsetHeight; // Trigger reflow
        ring.style.animation = 'pulse 0.5s infinite';
    });

    // Vibrate during hold
    if (navigator.vibrate) {
        navigator.vibrate([100, 100, 100]);
    }
}

/**
 * Stop SOS button holding timer
 */
function stopSOSHolding() {
    if (!sosState.isTriggering) return;

    sosState.isTriggering = false;

    // Clear hold timer
    if (sosState.holdTimer) {
        clearTimeout(sosState.holdTimer);
        sosState.holdTimer = null;
    }

    // Reset visual feedback
    if (sosButton) {
        sosButton.style.transform = 'translate(-50%, -50%)';
        sosButton.style.boxShadow = '0 10px 40px rgba(255, 65, 108, 0.4)';
    }

    // Reset pulse animation
    const pulseRings = document.querySelectorAll('.pulse-ring');
    pulseRings.forEach(ring => {
        ring.style.animation = 'pulse 2s infinite';
    });
}

/**
 * Handle SOS button click (quick press)
 */
function handleSOSClick(e) {
    e.preventDefault();

    // Only handle if not in holding state
    if (!sosState.isTriggering && sosButton && !sosButton.disabled) {
        // Show instructions for long press
        appUtils.showNotification('Press and hold for 3 seconds to trigger SOS', 'info');
    }
}

/**
 * Show confirmation modal
 */
function showConfirmation() {
    if (!confirmationModal) return;

    // Update modal with current location info
    updateConfirmationDetails();

    // Show modal
    confirmationModal.style.display = 'flex';

    // Prevent background scrolling
    document.body.style.overflow = 'hidden';

    // Focus on cancel button for accessibility
    if (cancelSOSButton) {
        cancelSOSButton.focus();
    }
}

/**
 * Update confirmation modal with current details
 */
function updateConfirmationDetails() {
    const warningElement = document.querySelector('.warning');
    if (warningElement) {
        const contactsCount = appState.emergencyContacts.length;
        warningElement.textContent =
            `This will send your location to ${contactsCount} emergency contact${contactsCount !== 1 ? 's' : ''}!`;
    }
}

/**
 * Hide confirmation modal
 */
function hideConfirmation() {
    if (!confirmationModal) return;

    confirmationModal.style.display = 'none';
    document.body.style.overflow = '';

    // Reset SOS state
    sosState.isTriggering = false;

    // Stop any vibration
    if (navigator.vibrate) {
        navigator.vibrate(0);
    }
}

/**
 * Confirm SOS trigger
 */
function confirmSOSTrigger() {
    hideConfirmation();

    // Trigger SOS
    triggerSOS();
}

/**
 * Main SOS trigger function
 */
function triggerSOS() {
    if (sosState.alertActive) return;

    // Check requirements
    const requirements = appUtils.checkAppRequirements();
    if (!requirements.contacts) {
        appUtils.showNotification('Add at least one emergency contact first!', 'error');
        return;
    }

    // Set active state
    sosState.alertActive = true;
    sosState.lastTrigger = Date.now();

    // Start emergency sequence
    startEmergencySequence();

    // Log the SOS trigger
    logSOSTrigger();

    // Show success notification
    appUtils.showNotification('SOS Alert sent to emergency contacts!', 'success');

    // Update last SOS time display
    updateLastSOSTime();
}

/**
 * Start emergency sequence
 */
function startEmergencySequence() {
    // Play alarm sound
    if (sosAlertSound) {
        sosAlertSound.currentTime = 0;
        sosAlertSound.play().catch(e => {
            console.log('Audio play failed:', e);
            // Fallback to using appUtils
            appUtils.playSound('sosAlertSound');
        });
    }

    // Visual feedback
    if (sosButton) {
        sosButton.style.animation = 'none';
        sosButton.offsetHeight; // Trigger reflow
        sosButton.style.animation = 'pulseEmergency 0.5s infinite';

        // Create CSS animation if it doesn't exist
        if (!document.getElementById('pulseEmergencyStyle')) {
            const style = document.createElement('style');
            style.id = 'pulseEmergencyStyle';
            style.textContent = `
                @keyframes pulseEmergency {
                    0% { box-shadow: 0 0 0 0 rgba(255, 65, 108, 0.7); }
                    70% { box-shadow: 0 0 0 20px rgba(255, 65, 108, 0); }
                    100% { box-shadow: 0 0 0 0 rgba(255, 65, 108, 0); }
                }
            `;
            document.head.appendChild(style);
        }
    }

    // Vibrate pattern for emergency
    if (navigator.vibrate) {
        navigator.vibrate([500, 250, 500, 250, 500]);
    }

    // Flash screen (if supported and appropriate)
    if (document.body.classList.contains('dark-theme')) {
        document.body.style.backgroundColor = '#ff416c';
        setTimeout(() => {
            document.body.style.backgroundColor = '';
        }, 100);
    }

    // Simulate sending alerts to contacts
    simulateContactAlerts();

    // Auto reset after 30 seconds
    setTimeout(() => {
        resetEmergencySequence();
    }, 30000);
}

/**
 * Simulate sending alerts to emergency contacts
 */
function simulateContactAlerts() {
    const contacts = appState.emergencyContacts;

    if (contacts.length === 0) return;

    // Create notification for each contact
    contacts.forEach((contact, index) => {
        setTimeout(() => {
            // In a real app, this would send SMS/email/notification
            console.log(`Alert sent to ${contact.name} (${contact.phone})`);

            // Simulate delivery
            if (Math.random() > 0.1) { // 90% success rate simulation
                console.log(`✓ Alert delivered to ${contact.name}`);
            } else {
                console.log(`✗ Alert failed for ${contact.name}`);
            }
        }, index * 1000); // Stagger alerts
    });
}

/**
 * Reset emergency sequence
 */
function resetEmergencySequence() {
    sosState.alertActive = false;

    // Stop sound
    if (sosAlertSound) {
        sosAlertSound.pause();
        sosAlertSound.currentTime = 0;
    }

    // Reset visual feedback
    if (sosButton) {
        sosButton.style.animation = '';
    }

    // Stop vibration
    if (navigator.vibrate) {
        navigator.vibrate(0);
    }

    // Show reset notification
    appUtils.showNotification('Emergency sequence completed. Stay safe!', 'info');
}

/**
 * Log SOS trigger to history
 */
function logSOSTrigger() {
    const logEntry = {
        id: generateId(),
        timestamp: Date.now(),
        location: appState.location,
        contactsNotified: appState.emergencyContacts.map(c => c.name),
        status: 'triggered'
    };

    // Add to logs
    appState.sosLogs.push(logEntry);

    // Save to localStorage
    try {
        localStorage.setItem('shield_sos_logs', JSON.stringify(appState.sosLogs));
    } catch (error) {
        console.error('Error saving SOS log:', error);
    }

    // Dispatch event for other modules
    document.dispatchEvent(new CustomEvent('sosTriggered', {
        detail: { log: logEntry }
    }));
}

/**
 * Generate unique ID for logs
 */
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * Update last SOS time display
 */
function updateLastSOSTime() {
    const lastSOSTimeElement = document.getElementById('lastSOSTime');
    if (lastSOSTimeElement) {
        const now = new Date();
        lastSOSTimeElement.textContent = now.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
        });
    }
}

/**
 * Refresh location
 */
function refreshLocation() {
    if (refreshLocationButton) {
        // Add loading animation
        refreshLocationButton.style.animation = 'spin 1s linear';
        refreshLocationButton.disabled = true;

        // Create spin animation if it doesn't exist
        if (!document.getElementById('spinAnimationStyle')) {
            const style = document.createElement('style');
            style.id = 'spinAnimationStyle';
            style.textContent = `
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `;
            document.head.appendChild(style);
        }
    }

    // Request new location
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                // Success
                handleLocationSuccess(position);
                appUtils.showNotification('Location updated successfully', 'success');
            },
            (error) => {
                // Error
                handleLocationError(error);
                appUtils.showNotification('Failed to update location', 'error');
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    }

    // Reset button after 2 seconds
    setTimeout(() => {
        if (refreshLocationButton) {
            refreshLocationButton.style.animation = '';
            refreshLocationButton.disabled = false;
        }
    }, 2000);
}

/**
 * Handle keyboard shortcuts for accessibility
 */
function handleKeyboardShortcuts(e) {
    // Alt + S for SOS (when not in input field)
    if (e.altKey && e.key === 's' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        showConfirmation();
    }

    // Escape to cancel SOS
    if (e.key === 'Escape' && confirmationModal &&
        confirmationModal.style.display === 'flex') {
        hideConfirmation();
    }
}

/**
 * Get SOS statistics
 */
function getSOSStats() {
    return {
        totalTriggers: appState.sosLogs.length,
        lastTrigger: sosState.lastTrigger,
        isActive: sosState.alertActive,
        contactsCount: appState.emergencyContacts.length
    };
}

/**
 * Test SOS functionality (for demo purposes)
 */
function testSOS() {
    if (appState.emergencyContacts.length === 0) {
        appUtils.showNotification('Add emergency contacts first to test SOS', 'warning');
        return;
    }

    appUtils.showNotification('Testing SOS functionality...', 'info');

    // Simulate trigger without actual alerts
    const testLog = {
        id: 'test-' + generateId(),
        timestamp: Date.now(),
        location: appState.location || { latitude: 0, longitude: 0 },
        contactsNotified: appState.emergencyContacts.map(c => c.name),
        status: 'test'
    };

    console.log('SOS Test:', testLog);
    appUtils.showNotification('SOS test completed successfully', 'success');
}

// Initialize SOS when DOM is loaded
document.addEventListener('DOMContentLoaded', initSOS);

// Export SOS functions for other modules
window.sosModule = {
    triggerSOS,
    getSOSStats,
    testSOS,
    refreshLocation
};

