let selectedLocation;

function setupLocation() {
  const button = document.querySelector('#device-location');
  const mapElement = document.querySelector('#location-map');
  const status = document.querySelector('#location-status');
  const mapsError = document.querySelector('#maps-error');
  const key = document.querySelector('meta[name="frames-google-maps-key"]')?.content;
  let marker;
  let map;
  let locationRequest = 0;

  function updateMap() {
    if (!map || !selectedLocation) return;
    const position = { lat: selectedLocation.latitude, lng: selectedLocation.longitude };
    marker.position = position;
    marker.map = map;
    map.setCenter(position);
    map.setZoom(16);
  }

  function selectLocation(latitude, longitude, label) {
    selectedLocation = { latitude, longitude };
    status.textContent = label;
    updateMap();
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    const request = ++locationRequest;
    status.textContent = 'Getting your device location…';
    try {
      const { latitude, longitude } = await window.frames.getLocation();
      if (request === locationRequest) selectLocation(latitude, longitude, 'Device location selected.');
    } catch (error) {
      if (request === locationRequest) status.textContent = error.message + ' You can search for an address instead.';
    } finally {
      button.disabled = false;
    }
  });

  function mapsUnavailable() {
    mapsError.textContent = 'Google Maps is unavailable. You can still use your device location.';
    mapsError.hidden = false;
  }

  window.gm_authFailure = mapsUnavailable;
  if (!key) {
    mapsUnavailable();
    return;
  }

  async function loadPicker() {
    await loadGoogleMaps(key);
    const [{ Map }, { AdvancedMarkerElement }, { AutocompleteSuggestion, AutocompleteSessionToken }] = await Promise.all([
      google.maps.importLibrary('maps'),
      google.maps.importLibrary('marker'),
      google.maps.importLibrary('places'),
    ]);
    mapElement.hidden = false;
    map = new Map(mapElement, {
      center: { lat: 51, lng: 10 },
      zoom: 4,
      mapId: 'DEMO_MAP_ID',
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      gestureHandling: 'cooperative',
    });
    marker = new AdvancedMarkerElement({ title: 'Selected location' });
    updateMap();

    const address = document.querySelector('#address-query');
    const results = document.querySelector('#address-results');
    let token;
    let searchRequest = 0;

    function clearResults() {
      results.hidden = true;
      results.replaceChildren();
    }

    async function chooseAddress(prediction) {
      const request = ++locationRequest;
      clearResults();
      token = undefined;
      status.textContent = 'Finding the selected address…';
      try {
        const place = prediction.toPlace();
        await place.fetchFields({ fields: ['location', 'formattedAddress'] });
        if (!place.location) throw new Error('No location');
        if (request === locationRequest) {
          address.value = place.formattedAddress || prediction.text.toString();
          selectLocation(place.location.lat(), place.location.lng(), address.value);
        }
      } catch {
        if (request === locationRequest) {
          status.textContent = 'We couldn’t find that address. Search again or use your device location.';
        }
      }
    }

    async function searchAddress() {
      const input = address.value.trim();
      const request = ++searchRequest;
      clearResults();
      mapsError.hidden = true;
      if (!input) {
        mapsError.textContent = 'Enter an address to search.';
        mapsError.hidden = false;
        return;
      }
      results.setAttribute('aria-busy', 'true');
      try {
        token ??= new AutocompleteSessionToken();
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({ input, sessionToken: token });
        if (request !== searchRequest) return;
        const predictions = suggestions.map(suggestion => suggestion.placePrediction).filter(Boolean);
        for (const prediction of predictions) {
          const item = document.createElement('li');
          const option = document.createElement('button');
          option.className = 'secondary';
          option.type = 'button';
          option.textContent = prediction.text.toString();
          option.addEventListener('click', () => chooseAddress(prediction));
          item.append(option);
          results.append(item);
        }
        results.hidden = predictions.length === 0;
        mapsError.textContent = predictions.length ? '' : 'No matches. Try a street address or landmark.';
        mapsError.hidden = predictions.length > 0;
      } catch {
        if (request !== searchRequest) return;
        mapsError.textContent = 'Address search is unavailable. Try your device location instead.';
        mapsError.hidden = false;
      } finally {
        if (request === searchRequest) results.removeAttribute('aria-busy');
      }
    }

    document.querySelector('#search-address').addEventListener('click', searchAddress);
    address.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      searchAddress();
    });
    address.addEventListener('input', () => {
      searchRequest++;
      clearResults();
      results.removeAttribute('aria-busy');
    });
    document.querySelector('#address-search').hidden = false;
  }

  loadPicker().catch(mapsUnavailable);
}

function loadGoogleMaps(key) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = setTimeout(() => reject(new Error('Google Maps timed out')), 12000);
    window.framesMapsReady = () => {
      clearTimeout(timeout);
      resolve();
    };
    const url = new URL('https://maps.googleapis.com/maps/api/js');
    url.search = new URLSearchParams({
      key, v: 'weekly', loading: 'async', callback: 'framesMapsReady', auth_referrer_policy: 'origin',
    });
    script.src = url;
    script.async = true;
    script.onerror = () => {
      clearTimeout(timeout);
      reject(new Error('Google Maps could not load'));
    };
    document.head.append(script);
  });
}
