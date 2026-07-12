/* =============================================================
   BACKBONE.JS + VANILLA JAVASCRIPT — Travel Search Bar

   DIFFERENCES FROM THE JQUERY VERSION:
   -------------------------------------
   1. NO jQuery loaded — we use native DOM APIs instead:
      - document.querySelector()     replaces $()
      - element.addEventListener()   replaces $.on()
      - element.classList.toggle()   replaces $.toggleClass()
      - element.innerHTML            replaces $.html()
      - element.closest()            replaces $.closest()

   2. Backbone normally depends on jQuery for:
      - this.$()   → scoped element queries
      - this.$el   → jQuery-wrapped root element
      We override these with vanilla equivalents.

   3. Event binding in `events` hash still works because
      Backbone delegates to its internal _delegate method,
      which we can make work with native addEventListener.
      BUT: to keep things explicit, we bind events manually
      in render() using addEventListener.

   SAME ARCHITECTURE:
   - Model holds state + business logic
   - View renders HTML + handles events
   - Model.set() → 'change' event → View.render()
   ============================================================= */

(function () {
  // IIFE (Immediately Invoked Function Expression):
  // Wraps all our code in a function scope so variables don't
  // leak into the global scope. Equivalent to jQuery's $(function(){}).
  // We wait for DOMContentLoaded to ensure the DOM is ready.

  document.addEventListener('DOMContentLoaded', function () {

    /* =============================================================
       MODEL: SearchModel

       Identical to the jQuery version — Models are pure data/logic,
       they don't touch the DOM, so they don't need jQuery at all.
       ============================================================= */
    var SearchModel = Backbone.Model.extend({

      defaults: {
        destination: '',
        arrivalDate: '',
        departureDate: '',
        adults: 2,
        children: 0
      },

      totalParticipants: function () {
        return this.get('adults') + this.get('children');
      },

      formatDate: function (dateStr) {
        if (!dateStr) return null;
        var months = [
          'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
          'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'
        ];
        var date = new Date(dateStr);
        return date.getDate() + ' ' + months[date.getMonth()];
      },

      validate: function (attrs) {
        if (attrs.adults < 1) {
          return 'At least one adult is required';
        }
        if (attrs.children < 0) {
          return 'Children count cannot be negative';
        }
      }
    });


    /* =============================================================
       VIEW: SearchBarView (Vanilla JS version)

       KEY DIFFERENCES FROM JQUERY VERSION:

       1. We don't use Backbone's `events` hash because it relies
          on jQuery's event delegation internally. Instead, we bind
          events manually in bindEvents() using addEventListener.

       2. this.$el / this.$() are replaced with:
          - this.el                           (raw DOM element)
          - this.el.querySelector('.class')   (scoped search)
          - this.el.innerHTML = '...'         (set content)

       3. We use .bind(this) instead of $.proxy() to ensure
          'this' refers to the View inside event handlers.
       ============================================================= */
    var SearchBarView = Backbone.View.extend({

      // el: the root DOM element. Backbone will set this.el to the
      // actual DOM node (not jQuery-wrapped in vanilla mode).
      el: '#search-app',

      // Same template as jQuery version — _.template is from Underscore,
      // not jQuery, so it works identically.
      template: _.template(
        '<div class="search-container">' +
          '<div class="search-bar">' +

            // --- DESTINATION ---
            '<div class="search-section search-section--destination">' +
              '<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
                '<circle cx="11" cy="11" r="8"/>' +
                '<path d="M21 21l-4.35-4.35"/>' +
              '</svg>' +
              '<input type="text" class="search-input js-destination"' +
                ' placeholder="Saisissez une destination, un pays, une région..."' +
                ' value="<%= destination %>">' +
            '</div>' +

            // --- DATES ---
            '<div class="search-section search-section--dates">' +
              '<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
                '<rect x="3" y="4" width="18" height="18" rx="2"/>' +
                '<path d="M16 2v4M8 2v4M3 10h18"/>' +
              '</svg>' +
              '<div class="date-field">' +
                '<span class="date-label js-arrival-label"><%= arrivalLabel %></span>' +
                '<input type="date" class="hidden-date-input js-arrival-input">' +
              '</div>' +
              '<span class="date-separator">&rarr;</span>' +
              '<div class="date-field">' +
                '<span class="date-label js-departure-label"><%= departureLabel %></span>' +
                '<input type="date" class="hidden-date-input js-departure-input">' +
              '</div>' +
            '</div>' +

            // --- PARTICIPANTS ---
            '<div class="search-section search-section--participants js-participants-section">' +
              '<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
                '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>' +
                '<circle cx="12" cy="7" r="4"/>' +
              '</svg>' +
              '<span class="participants-text js-participants-text">' +
                '<%= totalParticipants %> participant<%= totalParticipants > 1 ? "s" : "" %>' +
              '</span>' +
              '<svg class="chevron-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
                '<path d="M6 9l6 6 6-6"/>' +
              '</svg>' +
              '<div class="participants-dropdown js-dropdown">' +
                '<div class="dropdown-row">' +
                  '<span class="dropdown-label">Adultes</span>' +
                  '<div class="dropdown-controls">' +
                    '<button class="dropdown-btn js-adults-minus">&minus;</button>' +
                    '<span class="dropdown-count js-adults-count"><%= adults %></span>' +
                    '<button class="dropdown-btn js-adults-plus">+</button>' +
                  '</div>' +
                '</div>' +
                '<div class="dropdown-row">' +
                  '<span class="dropdown-label">Enfants</span>' +
                  '<div class="dropdown-controls">' +
                    '<button class="dropdown-btn js-children-minus">&minus;</button>' +
                    '<span class="dropdown-count js-children-count"><%= children %></span>' +
                    '<button class="dropdown-btn js-children-plus">+</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            // --- SEARCH BUTTON ---
            '<button class="search-button js-search-btn">Rechercher</button>' +
          '</div>' +
        '</div>'
      ),

      initialize: function () {
        // listenTo still works without jQuery — it's pure Backbone/Underscore
        this.listenTo(this.model, 'change', this.render);

        // Ensure 'this' context in the document click handler.
        // .bind(this) is the vanilla JS equivalent of $.proxy(fn, this).
        this._onDocumentClick = this.onDocumentClick.bind(this);
        document.addEventListener('click', this._onDocumentClick);

        this.render();
      },

      /* render: Same pattern as jQuery version, but using vanilla DOM.

         VANILLA EQUIVALENT:
         jQuery:   this.$el.html(htmlString)
         Vanilla:  this.el.innerHTML = htmlString

         After setting innerHTML, we call bindEvents() to attach
         event listeners to the newly created elements. */
      render: function () {
        var data = {
          destination: this.model.get('destination'),
          arrivalLabel: this.model.formatDate(this.model.get('arrivalDate')) || 'Arrivée',
          departureLabel: this.model.formatDate(this.model.get('departureDate')) || 'Départ',
          totalParticipants: this.model.totalParticipants(),
          adults: this.model.get('adults'),
          children: this.model.get('children')
        };

        // VANILLA: use .innerHTML instead of jQuery's .html()
        this.el.innerHTML = this.template(data);

        // Since we replaced all DOM nodes, we must re-bind events.
        // In the jQuery version, event delegation handles this automatically.
        // In vanilla JS, we bind directly to elements, so we re-bind after render.
        this.bindEvents();

        return this;
      },

      /* bindEvents: Manually attach event listeners using addEventListener.

         This replaces Backbone's `events` hash, which needs jQuery.

         PATTERN:
         element.addEventListener('eventType', handler.bind(this))

         .bind(this) ensures 'this' inside the handler refers to the View,
         not the DOM element that was clicked. Without .bind, 'this' would
         be the <button> or <input> element. */
      bindEvents: function () {
        var self = this;  // Save reference for closures (alternative to .bind)

        // --- Destination input ---
        // querySelector: vanilla equivalent of this.$('.js-destination')
        var destinationInput = this.el.querySelector('.js-destination');
        if (destinationInput) {
          destinationInput.addEventListener('input', function (e) {
            // e.target.value: vanilla equivalent of $(this).val()
            self.model.set('destination', e.target.value, { silent: true });
          });
        }

        // --- Date inputs ---
        var arrivalInput = this.el.querySelector('.js-arrival-input');
        if (arrivalInput) {
          arrivalInput.addEventListener('change', function (e) {
            self.model.set('arrivalDate', e.target.value);
          });
        }

        var departureInput = this.el.querySelector('.js-departure-input');
        if (departureInput) {
          departureInput.addEventListener('change', function (e) {
            self.model.set('departureDate', e.target.value);
          });
        }

        // --- Participants section (toggle dropdown) ---
        var participantsSection = this.el.querySelector('.js-participants-section');
        if (participantsSection) {
          participantsSection.addEventListener('click', function (e) {
            // closest(): vanilla equivalent of $.closest()
            // Checks if click was inside the dropdown (if so, ignore)
            if (e.target.closest('.participants-dropdown')) return;
            // classList.toggle(): vanilla equivalent of $.toggleClass()
            var dropdown = self.el.querySelector('.js-dropdown');
            if (dropdown) {
              dropdown.classList.toggle('is-open');
            }
          });
        }

        // --- Adults minus button ---
        var adultsMinus = this.el.querySelector('.js-adults-minus');
        if (adultsMinus) {
          adultsMinus.addEventListener('click', function (e) {
            e.stopPropagation();  // Don't trigger parent click (dropdown toggle)
            var current = self.model.get('adults');
            if (current > 1) {
              self.model.set('adults', current - 1);
            }
          });
        }

        // --- Adults plus button ---
        var adultsPlus = this.el.querySelector('.js-adults-plus');
        if (adultsPlus) {
          adultsPlus.addEventListener('click', function (e) {
            e.stopPropagation();
            self.model.set('adults', self.model.get('adults') + 1);
          });
        }

        // --- Children minus button ---
        var childrenMinus = this.el.querySelector('.js-children-minus');
        if (childrenMinus) {
          childrenMinus.addEventListener('click', function (e) {
            e.stopPropagation();
            var current = self.model.get('children');
            if (current > 0) {
              self.model.set('children', current - 1);
            }
          });
        }

        // --- Children plus button ---
        var childrenPlus = this.el.querySelector('.js-children-plus');
        if (childrenPlus) {
          childrenPlus.addEventListener('click', function (e) {
            e.stopPropagation();
            self.model.set('children', self.model.get('children') + 1);
          });
        }

        // --- Search button ---
        var searchBtn = this.el.querySelector('.js-search-btn');
        if (searchBtn) {
          searchBtn.addEventListener('click', function (e) {
            e.stopPropagation();

            var searchData = {
              destination: self.model.get('destination'),
              arrivalDate: self.model.get('arrivalDate'),
              departureDate: self.model.get('departureDate'),
              adults: self.model.get('adults'),
              children: self.model.get('children'),
              totalParticipants: self.model.totalParticipants()
            };

            console.log('=== Search Submitted ===');
            console.log(JSON.stringify(searchData, null, 2));
            alert('Recherche lancée ! Vérifiez la console pour les détails.');
          });
        }
      },

      // Close dropdown when clicking outside.
      // Uses native closest() — supported in all modern browsers.
      onDocumentClick: function (e) {
        var participantsSection = this.el.querySelector('.js-participants-section');
        // If click was NOT inside the participants section, close dropdown
        if (participantsSection && !e.target.closest('.js-participants-section')) {
          var dropdown = this.el.querySelector('.js-dropdown');
          if (dropdown) {
            // classList.remove(): vanilla equivalent of $.removeClass()
            dropdown.classList.remove('is-open');
          }
        }
      },

      /* remove: Clean up when the View is destroyed.

         In the jQuery version, Backbone handles cleanup automatically.
         In vanilla JS, we must manually remove document-level listeners
         to prevent memory leaks. */
      remove: function () {
        document.removeEventListener('click', this._onDocumentClick);
        // Call Backbone's default remove (clears this.el)
        Backbone.View.prototype.remove.call(this);
      }
    });


    /* =============================================================
       BOOTSTRAP: Create model + view and start the app
       ============================================================= */
    var searchModel = new SearchModel();

    var searchBarView = new SearchBarView({
      model: searchModel
    });
  });

})();
