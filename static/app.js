const $ = selector => document.querySelector(selector);
const auth = $('#auth');
const booking = $('#booking');
const loginForm = $('#login-form');
const bookingForm = $('#booking-form');
const notice = $('#notice');
let pendingHotel = null;

async function api(path, body) {
  const options = body === undefined ? {} : {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body)
  };
  const response = await fetch('/api/' + path, options);
  const data = response.status === 204 ? {} : await response.json();
  if (!response.ok) {
    const error = new Error(data.error || 'The request could not be completed.');
    error.status = response.status;
    throw error;
  }
  return data;
}

function report(error) {
  return error instanceof TypeError ? 'Could not connect to the server.' : error.message;
}

function openLogin() {
  auth.querySelector('.error').textContent = '';
  auth.showModal();
}

function hotelCard(hotel) {
  return [...document.querySelectorAll('[data-book]')].find(card => card.dataset.book === hotel);
}

function openBooking(hotel) {
  bookingForm.reset();
  bookingForm.elements.hotel.value = hotel;
  $('#hotel-title').textContent = 'Book ' + hotelCard(hotel).dataset.name;
  booking.querySelector('.error').textContent = '';
  booking.showModal();
}

function requestBooking(hotel) {
  pendingHotel = hotel;
  if (document.documentElement.dataset.signedIn === 'yes') openBooking(hotel);
  else openLogin();
}

document.querySelectorAll('[data-login]').forEach(button => {
  button.onclick = () => { pendingHotel = null; openLogin(); };
});
document.querySelectorAll('[data-book]').forEach(button => {
  button.onclick = () => requestBooking(button.dataset.book);
});
document.querySelectorAll('.close').forEach(button => {
  button.onclick = () => button.closest('dialog').close();
});
document.querySelectorAll('[data-filter]').forEach(button => {
  button.onclick = () => {
    document.querySelectorAll('[data-filter]').forEach(other => {
      other.setAttribute('aria-pressed', String(other === button));
    });
    document.querySelectorAll('[data-location]').forEach(card => {
      card.hidden = button.dataset.filter !== 'All' && card.dataset.location !== button.dataset.filter;
    });
  };
});

function onSubmit(form, action) {
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector('.primary');
    const errorText = form.querySelector('.error');
    submit.disabled = true;
    errorText.textContent = '';
    try {
      await action(Object.fromEntries(new FormData(form)));
    } catch (error) {
      errorText.textContent = report(error);
    } finally {
      submit.disabled = false;
    }
  };
}

onSubmit(loginForm, async fields => {
  await api('login', fields);
  if (pendingHotel) location.assign('/?hotel=' + encodeURIComponent(pendingHotel));
  else location.reload();
});

onSubmit(bookingForm, async fields => {
  try {
    await api('bookings', fields);
    location.assign('/trips');
  } catch (error) {
    if (error.status !== 401) throw error;
    booking.close();
    openLogin();
  }
});

const requestedHotel = new URLSearchParams(location.search).get('hotel');
if (hotelCard(requestedHotel)) {
  history.replaceState(null, '', '/');
  requestBooking(requestedHotel);
}

if ($('#logout')) $('#logout').onclick = async () => {
  try {
    await api('logout', {});
    location.assign('/');
  } catch (error) {
    notice.hidden = false;
    notice.textContent = report(error);
  }
};

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function loadTrips() {
  const trips = $('#trips');
  const search = $('#booking-search');
  const dateFormat = new Intl.DateTimeFormat('en', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
  const results = document.createElement('div');
  results.textContent = trips.textContent;
  const link = element('a','Find a hotel →');
  link.href = '/#collection';
  link.className = 'hero-link';
  trips.replaceChildren(results, link);

  let version = 0;
  let timer;
  async function fetchMatches(query, requestVersion) {
    try {
      const params = new URLSearchParams({hotel: query});
      const data = await api(`bookings?${params.toString()}`);
      if (requestVersion !== version) return;

      results.replaceChildren();
      for (const row of data.bookings.reverse()) {
        const item = document.createElement('article');
        item.className = 'trip';
        item.append(element('h2', row.hotel_name), element('p',
          dateFormat.format(new Date(row.check_in)) + ' — ' + dateFormat.format(new Date(row.check_out))));
        results.append(item);
      }
      if (!data.bookings.length) {
        results.append(element('p', query ? 'No bookings match your search.' : 'You have no bookings yet.'));
      }
    } catch (error) {
      if (requestVersion !== version) return;
      if (error.status === 401) location.reload();
      else results.textContent = report(error);
    }
  }

  search.disabled = false;
  search.addEventListener('input', () => {
    version += 1;
    clearTimeout(timer);
    timer = setTimeout(fetchMatches, 300, search.value, version);
  });
  fetchMatches('', version);
}
if ($('#trips')) loadTrips();
