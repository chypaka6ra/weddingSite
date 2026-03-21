(function() {if((/bot|google|yandex|baidu|bing|msn|duckduckbot|teoma|slurp|crawler|spider|robot|crawling|facebook/i.test(navigator.userAgent))===false&&typeof(sessionStorage)!='undefined'&&sessionStorage.getItem('visited')!=='y'&&document.visibilityState){var style=document.createElement('style');style.type='text/css';style.innerHTML='@media screen and (min-width: 980px) {.t-records {opacity: 0;}.t-records_animated {-webkit-transition: opacity ease-in-out .2s;-moz-transition: opacity ease-in-out .2s;-o-transition: opacity ease-in-out .2s;transition: opacity ease-in-out .2s;}.t-records.t-records_visible {opacity: 1;}}';document.getElementsByTagName('head')[0].appendChild(style);function t_setvisRecs(){var alr=document.querySelectorAll('.t-records');Array.prototype.forEach.call(alr,function(el) {el.classList.add("t-records_animated");});setTimeout(function() {Array.prototype.forEach.call(alr,function(el) {el.classList.add("t-records_visible");});sessionStorage.setItem("visited","y");},400);}
document.addEventListener('DOMContentLoaded',t_setvisRecs);}})();

(function() {
    'use strict';

    // Configuration
    const TELEGRAM_BOT_TOKEN = '8546114994:AAETuYT8Afu_4VWjXAmfWEDeUu7jnop8cjU'; // Replace with actual bot token
    const TELEGRAM_CHAT_ID = '780759394'; // Recipient chat ID

    // Function to handle form submission
    function handleFormSubmit(form) {
        console.log('[RSVP] Form submission detected');

        const inputs = form.querySelectorAll('input, textarea');
        const data = {
            name: '',
            visit: '',
            allergy: '',
            drinks: [],
            hotDishes: [],
            comments: ''
        };

        // Extract data from all inputs
        inputs.forEach(function(input) {
            const fieldName = input.name.toLowerCase();
            const value = input.value.trim();

            // Skip non-form fields
            if (fieldName.includes('tildaspec') || fieldName.includes('ссылка_event')) {
                return;
            }

            // Collect actual form data
            if (fieldName === 'name') {
                data.name = value;
            } else if (fieldName === 'visit') {
                if (input.checked) {
                    data.visit = value;
                }
            } else if (fieldName === 'allergy') {
                data.allergy = value;
            } else if (fieldName.includes('comment')) {
                data.comments = value;
            }

            console.log('[RSVP] Field:', fieldName, '=', value, '(checked:', input.checked, ')');
        });

        // Special handling for drink checkboxes - find drink field and extract its checkboxes
        const drinkFieldGroup = form.querySelector('[data-field-name="drink"]');
        if (drinkFieldGroup) {
            const drinkCheckboxes = drinkFieldGroup.querySelectorAll('input[type="checkbox"]:checked');
            drinkCheckboxes.forEach(function(checkbox) {
                const value = checkbox.value.trim();
                if (value && !data.drinks.includes(value)) {
                    data.drinks.push(value);
                    console.log('[RSVP] Drink checkbox:', value);
                }
            });
        }

        // Special handling for hot dish checkboxes - find hotDish field and extract its checkboxes
        const hotDishFieldGroup = form.querySelector('[data-field-name="hotDish"]');
        if (hotDishFieldGroup) {
            const hotDishCheckboxes = hotDishFieldGroup.querySelectorAll('input[type="checkbox"]:checked');
            hotDishCheckboxes.forEach(function(checkbox) {
                const value = checkbox.value.trim();
                if (value && !data.hotDishes.includes(value)) {
                    data.hotDishes.push(value);
                    console.log('[RSVP] Hot dish checkbox:', value);
                }
            });
        }

        console.log('[RSVP] Extracted data:', data);

        // Send to Telegram
        if (window.sendRSVPToTelegram && TELEGRAM_BOT_TOKEN) {
            window.sendRSVPToTelegram(data, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID)
                .then(function(result) {
                    console.log('[RSVP] ✓ Successfully sent to Telegram');
                    alert('Спасибо! Ваша заявка отправлена.');
                    form.reset();
                })
                .catch(function(error) {
                    console.error('[RSVP] ✗ Failed to send to Telegram:', error);
                    alert('Ошибка при отправке: ' + error.message);
                });
        }
    }

    // Wait for forms to load
    window.t_onReady(function() {
        console.log('[RSVP Integration] Looking for forms...');

        // Method 1: Direct form attachment
        const forms = document.querySelectorAll('.t-form, form');
        console.log('[RSVP Integration] Found', forms.length, 'forms');

        forms.forEach(function(form) {
            console.log('[RSVP] Attaching submit listener to form:', form.id || form.className);

            form.addEventListener('submit', function(e) {
                e.preventDefault();
                e.stopPropagation();
                handleFormSubmit(form);
            }, true);
        });

        // Method 2: Delegate submit events to body
        document.body.addEventListener('submit', function(e) {
            const form = e.target.closest('.t-form, form');
            if (form) {
                console.log('[RSVP] Captured form submission via delegation');
                e.preventDefault();
                e.stopPropagation();
                handleFormSubmit(form);
            }
        }, true);

        // Method 3: Monitor for button clicks
        document.body.addEventListener('click', function(e) {
            const btn = e.target.closest('button[type="submit"], input[type="submit"]');
            if (btn) {
                const form = btn.closest('.t-form, form');
                if (form) {
                    console.log('[RSVP] Form submit button clicked');
                    e.preventDefault();
                    e.stopPropagation();
                    handleFormSubmit(form);
                }
            }
        }, true);

        console.log('[RSVP Integration] ✓ Telegram bot integration loaded');
        console.log('[RSVP Integration] Chat ID:', TELEGRAM_CHAT_ID);
    });
})();