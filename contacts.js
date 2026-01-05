/**
 * SHIELD - Emergency Contacts Management
 * Handles CRUD operations for emergency contacts
 */

// DOM Elements
let contactForm;
let contactsList;
let contactTemplate;
let cancelFormButton;

// Contacts State
const contactsState = {
    editingId: null,
    validationErrors: {}
};

/**
 * Initialize contacts functionality
 */
function initContacts() {
    // Get DOM elements
    contactForm = document.getElementById('contactForm');
    contactsList = document.getElementById('contactsList');
    contactTemplate = document.getElementById('contactTemplate');
    cancelFormButton = document.getElementById('cancelForm');

    // Initialize event listeners
    initContactsEventListeners();

    // Load and display contacts
    loadContacts();

    console.log('Contacts module initialized');
}

/**
 * Initialize contacts event listeners
 */
function initContactsEventListeners() {
    // Form submission
    if (contactForm) {
        contactForm.addEventListener('submit', handleFormSubmit);
    }

    // Cancel form button
    if (cancelFormButton) {
        cancelFormButton.addEventListener('click', resetForm);
    }

    // Contact list events (delegated)
    if (contactsList) {
        contactsList.addEventListener('click', handleContactActions);
    }

    // Form validation on input
    const formInputs = document.querySelectorAll('#contactForm input, #contactForm select');
    formInputs.forEach(input => {
        input.addEventListener('input', validateField);
        input.addEventListener('blur', validateField);
    });
}

/**
 * Load and display contacts
 */
function loadContacts() {
    if (!contactsList) return;

    const contacts = appState.emergencyContacts;

    // Clear current list
    contactsList.innerHTML = '';

    if (contacts.length === 0) {
        // Show empty state
        const emptyState = createEmptyState();
        contactsList.appendChild(emptyState);
        return;
    }

    // Sort contacts by name
    const sortedContacts = [...contacts].sort((a, b) =>
        a.name.localeCompare(b.name)
    );

    // Create contact cards
    sortedContacts.forEach(contact => {
        const contactCard = createContactCard(contact);
        contactsList.appendChild(contactCard);
    });

    // Update contacts count on dashboard if it exists
    updateDashboardContactsCount();
}

/**
 * Create empty state element
 */
function createEmptyState() {
    const emptyDiv = document.createElement('div');
    emptyDiv.className = 'empty-state glass';
    emptyDiv.innerHTML = `
        <i class="fas fa-user-slash"></i>
        <h3>No Emergency Contacts</h3>
        <p>Add at least one emergency contact to use the SOS feature</p>
        <p class="warning-text">SOS will not work without emergency contacts!</p>
    `;
    return emptyDiv;
}

/**
 * Create contact card element
 */
function createContactCard(contact) {
    if (!contactTemplate) return document.createElement('div');

    // Clone template
    const template = contactTemplate.content.cloneNode(true);
    const card = template.querySelector('.contact-card');

    // Populate with contact data
    card.dataset.id = contact.id;

    // Name
    const nameElement = card.querySelector('.contact-name');
    nameElement.textContent = contact.name;

    // Phone
    const phoneElement = card.querySelector('.phone-number');
    phoneElement.textContent = formatPhoneNumber(contact.phone);

    // Relationship
    const relationElement = card.querySelector('.contact-relation');
    relationElement.textContent = formatRelationship(contact.relation);

    // Call button
    const callButton = card.querySelector('.call-btn');
    callButton.dataset.phone = contact.phone;

    // Delete button
    const deleteButton = card.querySelector('.delete-btn');
    deleteButton.dataset.id = contact.id;

    return card;
}

/**
 * Handle form submission
 */
function handleFormSubmit(e) {
    e.preventDefault();

    // Validate form
    if (!validateForm()) {
        appUtils.showNotification('Please fix the errors in the form', 'error');
        return;
    }

    // Get form data
    const formData = getFormData();

    if (contactsState.editingId) {
        // Update existing contact
        updateContact(contactsState.editingId, formData);
        appUtils.showNotification('Contact updated successfully', 'success');
    } else {
        // Add new contact
        addContact(formData);
        appUtils.showNotification('Contact added successfully', 'success');
    }

    // Reset form
    resetForm();

    // Reload contacts
    loadContacts();

    // Save to localStorage
    saveContacts();

    // Dispatch event for other modules
    document.dispatchEvent(new CustomEvent('contactsUpdated'));
}

/**
 * Get form data
 */
function getFormData() {
    const name = document.getElementById('contactName').value.trim();
    const phone = document.getElementById('contactPhone').value.trim();
    const relation = document.getElementById('contactRelation').value;

    return {
        id: contactsState.editingId || generateContactId(),
        name,
        phone: phone.replace(/\D/g, ''),
        relation,
        createdAt: contactsState.editingId ? undefined : Date.now(),
        updatedAt: Date.now()
    };
}

/**
 * Validate entire form
 */
function validateForm() {
    let isValid = true;
    contactsState.validationErrors = {};

    // Validate name
    const name = document.getElementById('contactName').value.trim();
    if (!name) {
        contactsState.validationErrors.name = 'Name is required';
        isValid = false;
    } else if (name.length < 2) {
        contactsState.validationErrors.name = 'Name must be at least 2 characters';
        isValid = false;
    }

    // Validate phone
    const phone = document.getElementById('contactPhone').value.trim();
    const cleanedPhone = phone.replace(/\D/g, '');
    if (!phone) {
        contactsState.validationErrors.phone = 'Phone number is required';
        isValid = false;
    } else if (!appUtils.validatePhoneNumber(phone)) {
        contactsState.validationErrors.phone = 'Enter a valid 10-digit phone number';
        isValid = false;
    }

    // Validate relationship
    const relation = document.getElementById('contactRelation').value;
    if (!relation) {
        contactsState.validationErrors.relation = 'Relationship is required';
        isValid = false;
    }

    // Update UI with validation errors
    updateValidationUI();

    return isValid;
}

/**
 * Validate individual field
 */
function validateField(e) {
    const field = e.target;
    const fieldId = field.id;
    const value = field.value.trim();

    let error = '';

    switch (fieldId) {
        case 'contactName':
            if (!value) {
                error = 'Name is required';
            } else if (value.length < 2) {
                error = 'Name must be at least 2 characters';
            }
            break;

        case 'contactPhone':
            const cleanedPhone = value.replace(/\D/g, '');
            if (!value) {
                error = 'Phone number is required';
            } else if (!appUtils.validatePhoneNumber(value)) {
                error = 'Enter a valid 10-digit phone number';
            }
            break;

        case 'contactRelation':
            if (!value) {
                error = 'Relationship is required';
            }
            break;
    }

    // Store error
    if (error) {
        contactsState.validationErrors[fieldId] = error;
    } else {
        delete contactsState.validationErrors[fieldId];
    }

    // Update field UI
    updateFieldValidationUI(field, error);
}

/**
 * Update field validation UI
 */
function updateFieldValidationUI(field, error) {
    const formGroup = field.closest('.form-group');
    if (!formGroup) return;

    // Remove existing error message
    const existingError = formGroup.querySelector('.error-message');
    if (existingError) {
        existingError.remove();
    }

    // Remove error styling
    field.classList.remove('error');

    if (error) {
        // Add error styling
        field.classList.add('error');

        // Add error message
        const errorElement = document.createElement('div');
        errorElement.className = 'error-message';
        errorElement.textContent = error;
        errorElement.style.color = '#ff416c';
        errorElement.style.fontSize = '0.875rem';
        errorElement.style.marginTop = '0.25rem';

        formGroup.appendChild(errorElement);
    }
}

/**
 * Update validation UI for all fields
 */
function updateValidationUI() {
    // Clear all error messages first
    document.querySelectorAll('.error-message').forEach(el => el.remove());
    document.querySelectorAll('.form-group input, .form-group select').forEach(el => {
        el.classList.remove('error');
    });

    // Add errors for each field
    Object.entries(contactsState.validationErrors).forEach(([fieldId, error]) => {
        const field = document.getElementById(fieldId);
        if (field) {
            updateFieldValidationUI(field, error);
        }
    });
}

/**
 * Add new contact
 */
function addContact(contactData) {
    // Check for duplicates
    const isDuplicate = appState.emergencyContacts.some(contact =>
        contact.phone === contactData.phone
    );

    if (isDuplicate) {
        appUtils.showNotification('Contact with this phone number already exists', 'error');
        return;
    }

    // Add contact
    appState.emergencyContacts.push(contactData);

    // Limit to 10 contacts maximum
    if (appState.emergencyContacts.length > 10) {
        appState.emergencyContacts.shift();
        appUtils.showNotification('Maximum 10 contacts allowed. Oldest contact removed.', 'warning');
    }
}

/**
 * Update existing contact
 */
function updateContact(contactId, updatedData) {
    const index = appState.emergencyContacts.findIndex(c => c.id === contactId);
    if (index !== -1) {
        appState.emergencyContacts[index] = {
            ...appState.emergencyContacts[index],
            ...updatedData,
            id: contactId // Ensure ID doesn't change
        };
    }
}

/**
 * Delete contact
 */
function deleteContact(contactId) {
    // Confirm deletion
    if (!confirm('Are you sure you want to delete this emergency contact?')) {
        return;
    }

    // Remove contact
    const initialLength = appState.emergencyContacts.length;
    appState.emergencyContacts = appState.emergencyContacts.filter(c => c.id !== contactId);

    if (appState.emergencyContacts.length < initialLength) {
        appUtils.showNotification('Contact deleted successfully', 'success');

        // Save changes
        saveContacts();

        // Reload contacts
        loadContacts();

        // Dispatch event
        document.dispatchEvent(new CustomEvent('contactsUpdated'));

        // Check if minimum contacts requirement is met
        if (appState.emergencyContacts.length === 0) {
            appUtils.showNotification('Add at least one contact to enable SOS', 'warning');
        }
    }
}

/**
 * Handle contact actions (call, delete)
 */
function handleContactActions(e) {
    const target = e.target;
    const button = target.closest('button');

    if (!button) return;

    const card = button.closest('.contact-card');
    if (!card) return;

    const contactId = card.dataset.id;

    if (button.classList.contains('call-btn')) {
        // Call contact
        const phone = button.dataset.phone;
        callContact(phone);
    } else if (button.classList.contains('delete-btn')) {
        // Delete contact
        deleteContact(contactId);
    }
}

/**
 * Call contact
 */
function callContact(phone) {
    // Format phone number for tel: link
    const formattedPhone = phone.replace(/\D/g, '');

    // Create confirmation dialog
    if (confirm(`Call ${formattedPhone}?`)) {
        // Create tel link and trigger click
        const telLink = document.createElement('a');
        telLink.href = `tel:${formattedPhone}`;
        telLink.style.display = 'none';
        document.body.appendChild(telLink);
        telLink.click();
        document.body.removeChild(telLink);
    }
}

/**
 * Reset form
 */
function resetForm() {
    if (!contactForm) return;

    contactForm.reset();
    contactsState.editingId = null;
    contactsState.validationErrors = {};

    // Clear validation UI
    document.querySelectorAll('.error-message').forEach(el => el.remove());
    document.querySelectorAll('.form-group input, .form-group select').forEach(el => {
        el.classList.remove('error');
    });

    // Update button text
    const submitButton = contactForm.querySelector('button[type="submit"]');
    if (submitButton) {
        submitButton.innerHTML = '<i class="fas fa-save"></i> Save Contact';
    }

    // Focus on name field
    const nameField = document.getElementById('contactName');
    if (nameField) {
        nameField.focus();
    }
}

/**
 * Save contacts to localStorage
 */
function saveContacts() {
    try {
        localStorage.setItem('shield_emergency_contacts',
            JSON.stringify(appState.emergencyContacts));
    } catch (error) {
        console.error('Error saving contacts:', error);
        appUtils.showNotification('Error saving contacts', 'error');
    }
}

/**
 * Generate unique contact ID
 */
function generateContactId() {
    return 'contact_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

/**
 * Format phone number for display
 */
function formatPhoneNumber(phone) {
    const cleaned = ('' + phone).replace(/\D/g, '');
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
    if (match) {
        return '(' + match[1] + ') ' + match[2] + '-' + match[3];
    }
    return phone;
}

/**
 * Format relationship for display
 */
function formatRelationship(relation) {
    const relations = {
        'family': 'Family Member',
        'friend': 'Friend',
        'police': 'Police',
        'neighbor': 'Neighbor',
        'other': 'Other'
    };

    return relations[relation] || relation;
}

/**
 * Update dashboard contacts count
 */
function updateDashboardContactsCount() {
    // This function is called from dashboard page to update count
    const countElement = document.getElementById('contactsCount');
    if (countElement) {
        countElement.textContent = appState.emergencyContacts.length;
    }
}

/**
 * Get contacts statistics
 */
function getContactsStats() {
    const contacts = appState.emergencyContacts;

    const stats = {
        total: contacts.length,
        byRelation: {},
        recentlyAdded: null
    };

    // Count by relation
    contacts.forEach(contact => {
        stats.byRelation[contact.relation] = (stats.byRelation[contact.relation] || 0) + 1;
    });

    // Get most recent contact
    if (contacts.length > 0) {
        const sorted = [...contacts].sort((a, b) => b.createdAt - a.createdAt);
        stats.recentlyAdded = sorted[0];
    }

    return stats;
}

/**
 * Export contacts to JSON file
 */
function exportContacts() {
    const data = JSON.stringify(appState.emergencyContacts, null, 2);
    appUtils.exportData(data, 'shield-contacts.json');
}

/**
 * Import contacts from JSON file
 */
function importContacts(file) {
    appUtils.importData(file, (error, data) => {
        if (error) {
            appUtils.showNotification('Error importing contacts: ' + error.message, 'error');
            return;
        }

        // Validate imported data
        if (!Array.isArray(data)) {
            appUtils.showNotification('Invalid contacts file format', 'error');
            return;
        }

        // Validate each contact
        const validContacts = data.filter(contact =>
            contact.name &&
            contact.phone &&
            appUtils.validatePhoneNumber(contact.phone.toString())
        );

        if (validContacts.length === 0) {
            appUtils.showNotification('No valid contacts found in file', 'error');
            return;
        }

        // Add imported contacts
        validContacts.forEach(contact => {
            const newContact = {
                ...contact,
                id: generateContactId(),
                createdAt: Date.now(),
                updatedAt: Date.now()
            };

            // Check for duplicates
            const isDuplicate = appState.emergencyContacts.some(c =>
                c.phone === newContact.phone
            );

            if (!isDuplicate) {
                appState.emergencyContacts.push(newContact);
            }
        });

        // Limit to 10 contacts
        if (appState.emergencyContacts.length > 10) {
            appState.emergencyContacts = appState.emergencyContacts.slice(-10);
            appUtils.showNotification('Maximum 10 contacts allowed. Oldest contacts removed.', 'warning');
        }

        // Save and reload
        saveContacts();
        loadContacts();

        appUtils.showNotification(`Imported ${validContacts.length} contacts successfully`, 'success');
    });
}

// Initialize contacts when DOM is loaded
document.addEventListener('DOMContentLoaded', initContacts);

// Export contacts functions for other modules
window.contactsModule = {
    loadContacts,
    getContactsStats,
    exportContacts,
    importContacts,
    validatePhoneNumber: appUtils.validatePhoneNumber
};  