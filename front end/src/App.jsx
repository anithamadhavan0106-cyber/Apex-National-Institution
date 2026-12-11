import { useState, useEffect } from 'react';
import {
  NAV_ITEMS,
  HERO_STATS,
  COURSES as STATIC_COURSES,
  EXPERIENCES,
} from './data/mockData';

function getDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function getCourseLogo(category = '', title = '') {
  const text = `${category} ${title}`.toLowerCase();
  if (text.includes('vision')) return '👁️';
  if (text.includes('agent')) return '⚡';
  if (text.includes('generative') || text.includes('ai') || text.includes('llm')) return '🤖';
  if (text.includes('web') || text.includes('stack')) return '💻';
  if (text.includes('data') || text.includes('analytics')) return '📊';
  if (text.includes('automation') || text.includes('plc')) return '⚙️';
  if (text.includes('business') || text.includes('management')) return '💼';
  return '🎓';
}

export default function App() {
  const [activePage, setActivePage] = useState('home');
  const [courses, setCourses] = useState(STATIC_COURSES);
  const [coursesLoading, setCoursesLoading] = useState(true);

  // Location & GPS state
  const [locationQuery, setLocationQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('All');
  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('Enter a city/address or click Use My GPS to find nearby institutions.');
  const [osmInstitutions, setOsmInstitutions] = useState([]);
  const [osmLoading, setOsmLoading] = useState(false);

  // Forms state
  const [certId, setCertId] = useState('');
  const [certResult, setCertResult] = useState(null);
  const [admissionSubmitted, setAdmissionSubmitted] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        const coursesRes = await fetch('/api/items');
        if (coursesRes.ok) {
          const data = await coursesRes.json();
          if (Array.isArray(data) && data.length > 0) {
            const existingTitles = new Set(data.map((c) => c.title));
            setCourses([
              ...data,
              ...STATIC_COURSES.filter((c) => !existingTitles.has(c.title)),
            ]);
          }
        }
      } catch {
        setCourses(STATIC_COURSES);
      } finally {
        setCoursesLoading(false);
      }
    };
    loadData();
  }, []);

  const fetchNearbyOsmInstitutions = async (lat, lng, label) => {
    setOsmLoading(true);
    setGpsStatus(`Searching nearby institutions around ${label}...`);
    try {
      const query = `[out:json][timeout:10];(node["amenity"~"college|university|school|training"](around:8000,${lat},${lng});way["amenity"~"college|university|school|training"](around:8000,${lat},${lng}););out center 15;`;
      const res = await fetch(
        `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`
      );
      if (!res.ok) throw new Error('Overpass error');
      const data = await res.json();
      const mapped = (data.elements || [])
        .filter((el) => el.tags && el.tags.name)
        .slice(0, 9)
        .map((el) => {
          const elLat = el.lat ?? el.center?.lat ?? lat;
          const elLng = el.lon ?? el.center?.lon ?? lng;
          const amenity = el.tags.amenity === 'university' ? 'National' : 'Local';
          return {
            id: `osm-${el.id}`,
            name: el.tags.name,
            city: el.tags['addr:city'] || label,
            level: amenity,
            lat: elLat,
            lng: elLng,
            address:
              el.tags['addr:full'] ||
              el.tags['addr:street'] ||
              `Near ${label}`,
            phone: el.tags.phone || el.tags['contact:phone'] || 'N/A',
            hours: el.tags.opening_hours || 'Mon–Sat, 9:00 AM – 5:00 PM',
            distanceKm: getDistanceKm(lat, lng, elLat, elLng),
          };
        });
      setOsmInstitutions(mapped);
      setGpsStatus(
        mapped.length > 0
          ? `Found ${mapped.length} nearby institutions around ${label}.`
          : `No OpenStreetMap colleges found within 8 km of ${label} — showing Apex campuses.`
      );
    } catch {
      setGpsStatus(`Could not reach map service — showing Apex campuses for ${label}.`);
    } finally {
      setOsmLoading(false);
    }
  };

  const handleSearchLocation = async (e) => {
    e.preventDefault();
    const q = locationQuery.trim();
    if (!q) return;
    setOsmLoading(true);
    setGpsStatus(`Looking up "${q}"...`);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      const results = await res.json();
      if (results && results.length > 0) {
        const lat = parseFloat(results[0].lat);
        const lng = parseFloat(results[0].lon);
        setGpsCoords({ lat, lng });
        await fetchNearbyOsmInstitutions(lat, lng, q);
      } else {
        setGpsStatus(`Location "${q}" not found on map — showing matching Apex campuses.`);
        setOsmLoading(false);
      }
    } catch {
      setGpsStatus(`Map lookup unavailable — showing Apex campuses.`);
      setOsmLoading(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported by your browser.');
      return;
    }
    setGpsStatus('Locating via GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setGpsCoords(coords);
        fetchNearbyOsmInstitutions(
          coords.lat,
          coords.lng,
          `GPS (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`
        );
      },
      () => {
        setGpsStatus('Unable to access GPS. Please enter a city or address below.');
      }
    );
  };

  const filteredCampuses = osmInstitutions
    .map((campus) => ({
      ...campus,
      distanceKm:
        campus.distanceKm !== undefined
          ? campus.distanceKm
          : gpsCoords
          ? getDistanceKm(gpsCoords.lat, gpsCoords.lng, campus.lat, campus.lng)
          : null,
    }))
    .filter((campus) => levelFilter === 'All' || campus.level === levelFilter)
    .sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      return 0;
    });

  const handleVerifyCert = (e) => {
    e.preventDefault();
    if (!certId.trim()) return;
    setCertResult({
      id: certId.trim().toUpperCase(),
      holder: 'Sample Graduate',
      program: 'Generative AI & LLM Engineering',
      status: 'Verified • Government Accredited',
    });
  };

  return (
    <div>
      <header className="site-header">
        <div className="container header-inner">
          <div className="brand" onClick={() => setActivePage('home')}>
            <svg
              width="36"
              height="36"
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <rect width="36" height="36" rx="9" fill="#1d4ed8" />
              <path
                d="M18 7L28 12.5L18 18L8 12.5L18 7Z"
                fill="#ffffff"
              />
              <path
                d="M11 15.5V22.5C11 24.5 14.1 26.5 18 26.5C21.9 26.5 25 24.5 25 22.5V15.5L18 19.3L11 15.5Z"
                fill="#93c5fd"
              />
            </svg>
            <span>Skill &amp; Career Portal</span>
          </div>
          <nav className="nav-links" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                className={`nav-btn ${activePage === item.id ? 'active' : ''}`}
                onClick={() => setActivePage(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="container">
        {activePage === 'home' && (
          <section className="hero">
            <div className="hero-grid">
              <div>
                <div className="pill-badge">
                  <span className="dot-green" />
                  Government Approved &amp; Accredited Institution
                </div>
                <h1>Empowering Careers with Recognized Skills &amp; Real Experience</h1>
                <p className="hero-desc">
                  Join 12,500+ graduates trained across industry-ready AI, technical,
                  management, and vocational programs. Explore courses, verify
                  certificates, find nearby campuses via GPS, or apply online.
                </p>
                <div className="btn-row">
                  <button
                    className="btn btn-primary"
                    onClick={() => setActivePage('admissions')}
                  >
                    Apply Online
                  </button>
                  <button
                    className="btn btn-outline"
                    onClick={() => setActivePage('certificates')}
                  >
                    Verify Certificate
                  </button>
                  <button
                    className="btn btn-outline"
                    onClick={() => setActivePage('locations')}
                  >
                    Find Nearby Campus
                  </button>
                </div>
                <div className="stats-grid">
                  {HERO_STATS.map((stat) => (
                    <div key={stat.label} className="stat-box">
                      <div className="stat-value">{stat.value}</div>
                      <div className="stat-label">{stat.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', fontSize: '0.82rem', color: '#475569' }}>
                  <span>✓ Multipage Portal</span>
                  <span>Reg. No: GOV/EDU/2008/4419</span>
                </div>
                <h3>Explore Pages</h3>
                <div className="quick-grid">
                  <button className="quick-tile" onClick={() => setActivePage('certificates')}>
                    <strong>🛡️ Certificates</strong>
                    <small>Govt. approvals &amp; verify</small>
                  </button>
                  <button className="quick-tile" onClick={() => setActivePage('locations')}>
                    <strong>📍 Locations</strong>
                    <small>GPS &amp; nearby campuses</small>
                  </button>
                  <button className="quick-tile" onClick={() => setActivePage('courses')}>
                    <strong>📚 Courses</strong>
                    <small>AI &amp; accredited programs</small>
                  </button>
                  <button className="quick-tile" onClick={() => setActivePage('experiences')}>
                    <strong>🎓 Experiences</strong>
                    <small>Alumni outcomes</small>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {activePage === 'courses' && (
          <section className="section">
            <div className="section-header">
              <h2>Accredited Courses</h2>
              <p>Industry-aligned AI, technology, and management programs.</p>
            </div>
            {coursesLoading ? (
              <p>Loading courses...</p>
            ) : (
              <div className="grid-2">
                {courses.map((course) => (
                  <div key={course.id} className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                      <span className="tag" style={{ marginBottom: 0 }}>{course.category}</span>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          background: '#eff6ff',
                          border: '1px solid #bfdbfe',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: '1.1rem',
                        }}
                      >
                        {getCourseLogo(course.category, course.title)}
                      </span>
                    </div>
                    <h3>{course.title}</h3>
                    <p style={{ color: '#475569', marginTop: '0.4rem' }}>{course.description}</p>
                    <div className="meta-row">
                      <span>⏱ {course.duration}</span>
                      <span>🏫 {course.mode}</span>
                      <span>💳 {course.fee}</span>
                    </div>
                    <button
                      className="btn btn-primary"
                      onClick={() => setActivePage('admissions')}
                    >
                      Apply for Program
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activePage === 'admissions' && (
          <section className="section">
            <div className="section-header">
              <h2>Online Admissions</h2>
              <p>Submit your application for the upcoming cohort.</p>
            </div>
            <div className="card" style={{ maxWidth: '640px' }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAdmissionSubmitted(true);
                }}
              >
                <div className="form-group">
                  <label>Full Name</label>
                  <input className="form-control" type="text" placeholder="Enter your full name" required />
                </div>
                <div className="form-group">
                  <label>Email Address</label>
                  <input className="form-control" type="email" placeholder="you@example.com" required />
                </div>
                <div className="form-group">
                  <label>Select Program</label>
                  <select className="form-control">
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.duration})
                      </option>
                    ))}
                  </select>
                </div>
                <button className="btn btn-primary" type="submit">
                  Submit Application
                </button>
              </form>
              {admissionSubmitted && (
                <div className="alert-success">
                  Application submitted! Our admissions counselor will reach out shortly.
                </div>
              )}
            </div>
          </section>
        )}

        {activePage === 'certificates' && (
          <section className="section">
            <div className="section-header">
              <h2>Certificate Verification</h2>
              <p>Verify government-accredited student credentials by certificate ID.</p>
            </div>
            <div className="card" style={{ maxWidth: '640px' }}>
              <form onSubmit={handleVerifyCert}>
                <div className="form-group">
                  <label>Certificate ID</label>
                  <input
                    className="form-control"
                    type="text"
                    placeholder="e.g., ANI-2026-8841"
                    value={certId}
                    onChange={(e) => setCertId(e.target.value)}
                    required
                  />
                </div>
                <button className="btn btn-primary" type="submit">
                  Verify Credential
                </button>
              </form>
              {certResult && (
                <div className="alert-success">
                  <strong>{certResult.id}</strong> — {certResult.holder} ({certResult.program})<br />
                  Status: {certResult.status}
                </div>
              )}
            </div>
          </section>
        )}

        {activePage === 'locations' && (
          <section className="section">
            <div className="section-header">
              <h2>GPS Campus Locator</h2>
              <p>Enter a city/address or use GPS tracking to find nearby Local and National institutions.</p>
            </div>

            <div className="card" style={{ marginBottom: '1.5rem' }}>
              <form onSubmit={handleSearchLocation} className="grid-2" style={{ alignItems: 'end' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Enter Location (City, Area, or Address)</label>
                  <input
                    className="form-control"
                    type="text"
                    placeholder="e.g., Chennai, Mumbai, New Delhi, Bengaluru..."
                    value={locationQuery}
                    onChange={(e) => setLocationQuery(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <button type="submit" className="btn btn-primary" disabled={osmLoading}>
                    {osmLoading ? 'Searching...' : '🔍 Find Nearby'}
                  </button>
                  <button type="button" className="btn btn-outline" onClick={handleUseGps} disabled={osmLoading}>
                    📍 Use My GPS
                  </button>
                  {['All', 'Local', 'National'].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`btn ${levelFilter === lvl ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setLevelFilter(lvl)}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </form>
              {gpsStatus && (
                <p style={{ marginTop: '0.75rem', fontSize: '0.88rem', color: '#1d4ed8', fontWeight: 500 }}>
                  {gpsStatus}
                </p>
              )}
            </div>

            <div className="grid-3">
              {filteredCampuses.map((campus) => (
                <div key={campus.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span className="tag" style={{ marginBottom: 0 }}>{campus.city}</span>
                    <span
                      className="tag"
                      style={{
                        marginBottom: 0,
                        background: campus.level === 'National' ? '#fef3c7' : '#dcfce7',
                        color: campus.level === 'National' ? '#92400e' : '#166534',
                      }}
                    >
                      {campus.level} Level
                    </span>
                  </div>
                  <h3>{campus.name}</h3>
                  <p style={{ color: '#475569', marginTop: '0.5rem' }}>{campus.address}</p>
                  <p style={{ color: '#475569', marginTop: '0.4rem', fontSize: '0.88rem' }}>
                    📞 {campus.phone}<br />
                    🕒 {campus.hours}
                    {campus.distanceKm !== null && (
                      <>
                        <br />
                        📍 ~{campus.distanceKm} km away
                      </>
                    )}
                  </p>
                </div>
              ))}
              {filteredCampuses.length === 0 && !osmLoading && (
                <p style={{ color: '#475569' }}>
                  No institutions loaded yet. Enter a location and click <strong>Find Nearby</strong> or click <strong>Use My GPS</strong>.
                </p>
              )}
            </div>
          </section>
        )}

        {activePage === 'experiences' && (
          <section className="section">
            <div className="section-header">
              <h2>Student Experiences</h2>
              <p>Stories from graduates working across leading organizations.</p>
            </div>
            <div className="grid-3">
              {EXPERIENCES.map((exp) => (
                <div key={exp.name} className="card">
                  <span className="tag">{exp.program}</span>
                  <p style={{ fontStyle: 'italic', marginBottom: '1rem' }}>“{exp.quote}”</p>
                  <strong>{exp.name}</strong>
                  <div style={{ fontSize: '0.85rem', color: '#475569' }}>{exp.role}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activePage === 'about' && (
          <section className="section">
            <div className="section-header">
              <h2>About Our Portal</h2>
              <p>Established in 2008 • Reg. No: GOV/EDU/2008/4419</p>
            </div>
            <div className="card">
              <p>
                Our government-approved technical, management, and vocational
                training portal is dedicated to bridging the gap between classroom
                theory and industry execution. Across regional campuses, our labs
                and placement cells support learners from enrollment through career
                placement.
              </p>
            </div>
          </section>
        )}

        {activePage === 'contact' && (
          <section className="section">
            <div className="section-header">
              <h2>Contact Us</h2>
              <p>Have questions about programs, fees, or campus visits?</p>
            </div>
            <div className="grid-2">
              <div className="card">
                <h3 style={{ marginBottom: '1rem' }}>Headquarters &amp; Admissions Desk</h3>
                <p style={{ marginBottom: '0.75rem' }}>
                  <strong>📞 Phone (Default):</strong><br />
                  +91 11 2345 6789
                </p>
                <p style={{ marginBottom: '0.75rem' }}>
                  <strong>✉️ Email:</strong><br />
                  admissions@apexinstitute.edu.in
                </p>
                <p>
                  <strong>📍 Address:</strong><br />
                  42 Institutional Area, Sector 18,<br />
                  New Delhi 110001, India
                </p>
              </div>

              <div className="card">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setContactSubmitted(true);
                  }}
                >
                  <div className="form-group">
                    <label>Your Name</label>
                    <input className="form-control" type="text" placeholder="Full name" required />
                  </div>
                  <div className="form-group">
                    <label>Message</label>
                    <textarea className="form-control" rows="4" placeholder="How can we help?" required />
                  </div>
                  <button className="btn btn-primary" type="submit">
                    Send Message
                  </button>
                </form>
                {contactSubmitted && (
                  <div className="alert-success">
                    Thank you! Your message has been recorded.
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <svg width="22" height="22" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <rect width="36" height="36" rx="9" fill="#1d4ed8" />
              <path d="M18 7L28 12.5L18 18L8 12.5L18 7Z" fill="#ffffff" />
              <path d="M11 15.5V22.5C11 24.5 14.1 26.5 18 26.5C21.9 26.5 25 24.5 25 22.5V15.5L18 19.3L11 15.5Z" fill="#93c5fd" />
            </svg>
            © 2026 Skill &amp; Career Portal.
          </span>
          <span>Reg. No: GOV/EDU/2008/4419</span>
        </div>
      </footer>
    </div>
  );
}
