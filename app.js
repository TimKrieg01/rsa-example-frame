const details = document.querySelector('#details');
const loading = document.querySelector('#loading');
const selection = document.querySelector('#selection');
const receipt = document.querySelector('#receipt');
const feedback = document.querySelector('#error');
const lookup = document.querySelector('#lookup');
const confirm = document.querySelector('#select-garage');
const sdk = window.frames;
let lookupData;

function show(screen) {
  for (const section of [details, loading, selection, receipt]) section.hidden = section !== screen;
  feedback.hidden = true;
  screen.querySelector('h1').focus();
}

function error(message) {
  feedback.textContent = message;
  feedback.hidden = false;
}

function pending(heading, description) {
  document.querySelector('#loading-heading').textContent = heading;
  document.querySelector('#loading-description').textContent = description;
  show(loading);
}

function renderGarages(garages) {
  if (!Array.isArray(garages) || garages.some(garage =>
    typeof garage?.id !== 'string' || typeof garage.name !== 'string' || !Number.isFinite(garage.distanceKm)
  )) throw new Error('Invalid garage list');

  document.querySelector('#selection-description').textContent = garages.length
    ? 'Select the garage you would like to use.'
    : 'We found no garages nearby. Check your selected location and try again.';
  confirm.hidden = garages.length === 0;
  document.querySelector('#garages').replaceChildren(...garages.map(garage => {
    const option = document.createElement('label');
    option.className = 'garage';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'garageId';
    input.value = garage.id;
    input.required = true;
    const text = document.createElement('span');
    const subtitle = document.createElement('small');
    subtitle.textContent = [garage.address, `${garage.distanceKm} km away`].filter(Boolean).join(' · ');
    text.append(garage.name, subtitle);
    option.append(input, text);
    return option;
  }));
  show(selection);
}

function showReceipt(data) {
  document.querySelector('#receipt-message').textContent = data?.message || 'Your selection has been received.';
  show(receipt);
}

lookup.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = new FormData(lookup);
  lookupData = {
    firstName: fields.get('firstName').trim(),
    lastName: fields.get('lastName').trim(),
    passengerCount: Number(fields.get('passengerCount')),
    ...selectedLocation,
  };
  if (!lookupData.firstName || !lookupData.lastName) {
    error('Enter your first and last name.');
    return;
  }
  if (!selectedLocation) {
    error('Choose your location before looking up garages.');
    return;
  }
  pending('Finding nearby garages', 'We’re looking for garages near the location you entered.');
  try {
    const result = await sdk.send({ action: 'findGarages', data: lookupData });
    renderGarages(result.data?.garages);
  } catch {
    show(details);
    error('We couldn’t look up garages. Check your details and try again.');
  }
});

document.querySelector('#back').addEventListener('click', () => show(details));

confirm.addEventListener('submit', async event => {
  event.preventDefault();
  const garageId = new FormData(confirm).get('garageId');
  pending('Confirming your garage', 'We’re sending your selection.');
  try {
    const result = await sdk.send({ action: 'garageSelection', data: { ...lookupData, garageId } });
    if (result.sessionStatus !== 'completed') throw new Error('Selection did not complete');
    showReceipt(result.data);
  } catch {
    show(selection);
    error('We couldn’t confirm this garage. Try again.');
  }
});

const lookupButton = document.querySelector('#lookup-button');
lookupButton.disabled = true;
async function initialize() {
  try {
    if (typeof sdk?.getSession !== 'function' || typeof sdk?.send !== 'function') {
      error('Open this page using a Vapi Frames session link.');
      return;
    }
    const session = await sdk.getSession();
    if (session.sessionStatus === 'completed') showReceipt(session.data);
    else if (session.sessionStatus === 'open') {
      lookupButton.disabled = false;
      setupLocation();
    }
    else error('This session is no longer available.');
  } catch {
    error('This session could not be opened. Reload the page to try again.');
  }
}

initialize();
