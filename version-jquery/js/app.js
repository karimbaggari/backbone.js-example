/* =============================================================
   BACKBONE.JS + JQUERY — Travel Search Bar

   ARCHITECTURE OVERVIEW:
   ----------------------
   Backbone follows an MV* (Model-View-*) pattern:

   - Model:  Holds data + business logic (our search state)
   - View:   Renders UI + handles user events (the search bar)

   DATA FLOW:
   Model.set() → triggers "change" event → View.render() updates DOM
   User clicks → View event handler → Model.set() → cycle repeats

   This is ONE-WAY data binding:
   User Action → View → Model → View re-renders

   JQUERY'S ROLE:
   jQuery handles all DOM operations inside Backbone Views:
   - this.$el           → jQuery-wrapped root element
   - this.$('.class')   → Find elements inside the view (scoped search)
   - this.$el.html()    → Set innerHTML
   - $.proxy()          → Bind function context (alternative to _.bind)
   ============================================================= */

$(function () {
  // $(function() { ... }) is jQuery's "document ready" shorthand.
  // It waits until the DOM is fully loaded before running our code.
  // Without this, we'd try to find #search-app before it exists.

  /* =============================================================
     MODEL: SearchModel

     The Model is the "single source of truth" for our search state.
     Everything the UI needs to display comes from here.

     KEY BACKBONE CONCEPTS:
     - defaults: initial values (like state in React)
     - set(): update a value AND trigger a "change" event
     - get(): read a value
     - toJSON(): get all attributes as a plain object
     ============================================================= */
  var SearchModel = Backbone.Model.extend({

    // defaults: these are the initial values for every attribute.
    // Think of this as the "initial state" of the search form.
    defaults: {
      destination: '',        // What the user typed in the destination field
      arrivalDate: '',        // Selected arrival date (ISO string)
      departureDate: '',      // Selected departure date (ISO string)
      adults: 2,              // Number of adult participants
      children: 0             // Number of child participants
    },

    validate: function (attrs) {
      if (attrs.adults < 1) {
        return 'At least one adult is required';
      }
      if (attrs.children < 0) {
        return 'Children count cannot be negative';
      }
      if (attrs.arrivalDate >= attrs.departureDate) {
        return 'Arrival date must be before departure date';
      }
      if (attrs.arrivalDate < new Date().toISOString()) {
        return 'Arrival date must be in the future';
      }
      if (attrs.departureDate < new Date().toISOString()) {
        return 'Departure date must be in the future';
      }
      if (attrs.departureDate < attrs.arrivalDate) {
        return 'Departure date must be after arrival date';
      }
    },

    // totalParticipants: a computed property.
    // Models don't have built-in computed properties, so we add a method.
    // This keeps the calculation logic in the Model (not the View).
    totalParticipants: function () {
      return this.get('adults') + this.get('children');
    },

    // formatDate: converts an ISO date string to a readable French format.
    // e.g., "2026-07-15" → "15 juil."
    formatDate: function (dateStr) {
      if (!dateStr) return null;
      var months = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
        'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
      var date = new Date(dateStr);
      return date.getDate() + ' ' + months[date.getMonth()];
    },

    // validate: Backbone calls this automatically on set() if { validate: true }.
    // Returns an error string if invalid, or nothing (undefined) if valid.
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
     VIEW: SearchBarView

     The View connects the Model to the DOM:
     - render(): builds HTML from Model data
     - events: maps DOM events to handler methods
     - listenTo(): reacts to Model changes

     KEY BACKBONE CONCEPTS:
     - el / $el:  the root DOM element this View controls
     - template:  an Underscore template function (like Handlebars/EJS)
     - events:    declarative event delegation (jQuery-powered)
     - this.$():  scoped jQuery selector (searches only within this View)
     ============================================================= */
  var SearchBarView = Backbone.View.extend({

    // el: tells Backbone which existing DOM element this View manages.
    // Instead of creating a new element, we attach to #search-app.
    el: '#search-app',

    // template: Underscore's _.template() compiles an HTML string into
    // a reusable function. <%= variable %> inserts a value.
    // We define the full search bar HTML here as a template.
    template: _.template(
      '<div class="search-container">' +
        '<div class="search-bar">' +

          // --- DESTINATION SECTION ---
          '<div class="search-section search-section--destination">' +
            // SVG icon: magnifying glass (search icon)
            '<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
              '<circle cx="11" cy="11" r="8"/>' +   // The circle of the magnifying glass
              '<path d="M21 21l-4.35-4.35"/>' +      // The handle
            '</svg>' +
            // Text input: the user types their destination here
            '<input type="text" class="search-input js-destination"' +
              ' placeholder="Saisissez une destination, un pays, une région..."' +
              ' value="<%= destination %>">' +
          '</div>' +

          // --- DATES SECTION ---
          '<div class="search-section search-section--dates">' +
            // SVG icon: calendar
            '<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
              '<rect x="3" y="4" width="18" height="18" rx="2"/>' +   // Calendar body
              '<path d="M16 2v4M8 2v4M3 10h18"/>' +                   // Top tabs + line
            '</svg>' +
            // Arrival date: shows formatted date or default text
            '<div class="date-field">' +
              '<span class="date-label js-arrival-label"><%= arrivalLabel %></span>' +
              '<input type="date" class="hidden-date-input js-arrival-input">' +
            '</div>' +
            // Arrow separator between dates
            '<span class="date-separator">&rarr;</span>' +
            // Departure date
            '<div class="date-field">' +
              '<span class="date-label js-departure-label"><%= departureLabel %></span>' +
              '<input type="date" class="hidden-date-input js-departure-input">' +
            '</div>' +
          '</div>' +

          // --- PARTICIPANTS SECTION ---
          '<div class="search-section search-section--participants js-participants-section">' +
            // SVG icon: person
            '<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
              '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>' +  // Body
              '<circle cx="12" cy="7" r="4"/>' +                            // Head
            '</svg>' +
            // Participants count text
            '<span class="participants-text js-participants-text">' +
              '<%= totalParticipants %> participant<%= totalParticipants > 1 ? "s" : "" %>' +
            '</span>' +
            // Chevron (dropdown arrow)
            '<svg class="chevron-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
              '<path d="M6 9l6 6 6-6"/>' +
            '</svg>' +

            // --- DROPDOWN: appears when clicking participants ---
            '<div class="participants-dropdown js-dropdown">' +
              // Adults row
              '<div class="dropdown-row">' +
                '<span class="dropdown-label">Adultes</span>' +
                '<div class="dropdown-controls">' +
                  '<button class="dropdown-btn js-adults-minus">&minus;</button>' +
                  '<span class="dropdown-count js-adults-count"><%= adults %></span>' +
                  '<button class="dropdown-btn js-adults-plus">+</button>' +
                '</div>' +
              '</div>' +
              // Children row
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

    /* events: Backbone's declarative event binding.
       Format: { 'eventType cssSelector': 'methodName' }

       Under the hood, Backbone uses jQuery's event delegation:
       this.$el.on('click', '.js-search-btn', this.onSearch)

       This means events work even if the DOM is re-rendered,
       because delegation listens on the parent (this.$el),
       not on the specific child element. */
    events: {
      'input .js-destination':          'onDestinationInput',   // User types in destination
      'change .js-arrival-input':       'onArrivalChange',      // User picks arrival date
      'change .js-departure-input':     'onDepartureChange',    // User picks departure date
      'click .js-participants-section': 'onParticipantsClick',  // Toggle dropdown
      'click .js-adults-minus':         'onAdultsMinus',        // Decrease adults
      'click .js-adults-plus':          'onAdultsPlus',         // Increase adults
      'click .js-children-minus':       'onChildrenMinus',      // Decrease children
      'click .js-children-plus':        'onChildrenPlus',       // Increase children
      'click .js-search-btn':           'onSearch'              // Submit search
    },

    /* initialize: runs once when the View is created (like a constructor).

       We set up the Model-View binding here:
       - listenTo(model, 'change', render) means:
         "Whenever the model fires a 'change' event, call this.render()"

       listenTo vs on:
       - model.on('change', ...) binds directly to the model
       - this.listenTo(model, ...) lets the View track the binding,
         so it's automatically cleaned up when the View is removed.
         This prevents memory leaks. Always prefer listenTo. */
    initialize: function () {
      // Bind render to model changes — this is the heart of Backbone's reactivity.
      // When model.set() is called, 'change' fires, and render() runs.
      this.listenTo(this.model, 'change', this.render);

      // Initial render: display the search bar for the first time
      this.render();

      // Close dropdown when clicking outside the View.
      // We use $.proxy to bind 'this' context to the View instance.
      // Without $.proxy, 'this' inside the handler would be the DOM element.
      $(document).on('click', $.proxy(this.onDocumentClick, this));
    },

    /* render: the core method that updates the DOM.

       Every Backbone View has render(). The pattern is always:
       1. Get data from the model
       2. Run it through the template
       3. Set this.$el.html() with the result
       4. Return 'this' for chaining

       IMPORTANT: render() replaces ALL the HTML inside this.$el.
       This is a full re-render, not a diff/patch like React.
       That's why we use event delegation (see 'events' above). */
    render: function () {
      // Prepare template data — we build a plain object with everything
      // the template needs, including computed/formatted values.
      var data = {
        destination: this.model.get('destination'),
        arrivalLabel: this.model.formatDate(this.model.get('arrivalDate')) || 'Arrivée',
        departureLabel: this.model.formatDate(this.model.get('departureDate')) || 'Départ',
        totalParticipants: this.model.totalParticipants(),
        adults: this.model.get('adults'),
        children: this.model.get('children')
      };

      // Compile template with data and insert into DOM.
      // this.$el is the jQuery-wrapped #search-app element.
      this.$el.html(this.template(data));

      // Return 'this' — Backbone convention for method chaining:
      // var view = new SearchBarView(); view.render().doSomething();
      return this;
    },

    /* --- EVENT HANDLERS ---
       Each handler updates the Model. The Model fires 'change',
       which triggers render(), which updates the DOM.

       Notice: handlers receive a jQuery Event object (e).
       We use e.stopPropagation() to prevent event bubbling
       where needed (e.g., clicking dropdown buttons shouldn't
       close the dropdown). */

    // Called on every keystroke in the destination input.
    // 'input' event fires for typing, pasting, cutting — more reliable than 'keyup'.
    onDestinationInput: function (e) {
      // this.$('.js-destination') finds the input inside this View.
      // .val() gets the current input value (jQuery method).
      // { silent: true } prevents triggering 'change' → render(),
      // because we don't need to re-render for every keystroke
      // (the input already shows what the user typed).
      this.model.set('destination', this.$('.js-destination').val(), { silent: true });
    },

    // Called when the hidden date input changes (user picks a date).
    onArrivalChange: function (e) {
      this.model.set('arrivalDate', $(e.target).val());
    },

    onDepartureChange: function (e) {
      this.model.set('departureDate', $(e.target).val());
    },

    // Toggle the participants dropdown open/closed.
    onParticipantsClick: function (e) {
      // Don't toggle if user clicked a button inside the dropdown
      if ($(e.target).closest('.participants-dropdown').length) return;
      this.$('.js-dropdown').toggleClass('is-open');
    },

    // Adults counter: decrease (minimum 1)
    onAdultsMinus: function (e) {
      e.stopPropagation();  // Don't bubble up to onParticipantsClick
      var current = this.model.get('adults');
      if (current > 1) {
        this.model.set('adults', current - 1);
      }
    },

    // Adults counter: increase
    onAdultsPlus: function (e) {
      e.stopPropagation();
      this.model.set('adults', this.model.get('adults') + 1);
    },

    // Children counter: decrease (minimum 0)
    onChildrenMinus: function (e) {
      e.stopPropagation();
      var current = this.model.get('children');
      if (current > 0) {
        this.model.set('children', current - 1);
      }
    },

    // Children counter: increase
    onChildrenPlus: function (e) {
      e.stopPropagation();
      this.model.set('children', this.model.get('children') + 1);
    },

    // Close dropdown when clicking anywhere outside the participants section.
    onDocumentClick: function (e) {
      // $.closest() traverses up the DOM tree looking for a matching ancestor.
      // If the click target is NOT inside .js-participants-section, close it.
      if (!$(e.target).closest('.js-participants-section').length) {
        this.$('.js-dropdown').removeClass('is-open');
      }
    },

    // Search button handler: collect all form data and log it.
    // In a real app, this would trigger an API call or route navigation.
    onSearch: function (e) {
      e.stopPropagation();

      var searchData = {
        destination: this.model.get('destination'),
        arrivalDate: this.model.get('arrivalDate'),
        departureDate: this.model.get('departureDate'),
        adults: this.model.get('adults'),
        children: this.model.get('children'),
        totalParticipants: this.model.totalParticipants()
      };

      if (attrs.validate) {
        var error = this.model.validate(searchData);
        if (error) {
          alert(error);
          return;
        }
      }

      console.log('=== Search Submitted ===');
      console.log(JSON.stringify(searchData, null, 2));
      alert('Recherche lancée ! Vérifiez la console pour les détails.');
    }
  });


  /* =============================================================
     BOOTSTRAP: Create instances and start the app.

     This is the "entry point":
     1. Create a Model instance (with default data)
     2. Create a View instance, passing it the Model
     3. The View's initialize() calls render(), and the UI appears
     ============================================================= */

  // Create the Model — holds the search state
  var searchModel = new SearchModel();

  // Create the View — renders UI and handles events.
  // Passing { model: searchModel } makes it available as this.model inside the View.
  var searchBarView = new SearchBarView({
    model: searchModel
  });

  // The app is now running. The cycle is:
  // User interacts → View event handler → Model.set() → 'change' event → View.render()
});
