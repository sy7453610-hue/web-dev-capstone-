// Purpose: Reset demo data and create repeatable accounts, events, seats, and tickets.
require("dotenv").config();
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Event = require("../models/Event");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const connectDB = require("../config/db");
const { BRAND_NAME } = require("../../client/src/config/brand.json");

const demoPassword = "Test@1234";
const seatsPerRow = 10;

const generateSeats = (count) =>
  Array.from({ length: count }, (_, index) => ({
    seatNumber: `${String.fromCharCode(65 + Math.floor(index / seatsPerRow))}${(index % seatsPerRow) + 1}`,
    status: "available",
  }));

const accounts = [
  { name: `${BRAND_NAME} Admin`, email: "admin@ticketpop.com", role: "admin" },
  { name: "Aarav Events", email: "organizer1@ticketpop.com", role: "organizer" },
  { name: "Mira Live", email: "organizer2@ticketpop.com", role: "organizer" },
  { name: "Anaya Sharma", email: "user1@ticketpop.com", role: "user" },
  { name: "Kabir Mehta", email: "user2@ticketpop.com", role: "user" },
  { name: "Diya Iyer", email: "user3@ticketpop.com", role: "user" },
];

const eventSeeds = [
  {
    title: "Neon Nights Music Festival", category: "Concert", city: "Delhi", venue: "JLN Stadium Grounds",
    daysAhead: 10, time: "18:30", price: 1999, totalSeats: 120, organizerIndex: 1, posterFile: "concert-1.jpg",
    featured: true,
    description: "Delhi's open-air music festival brings independent performers and live bands together for a high-energy evening. Expect a lively crowd, food stalls and a full set beneath the stadium lights.",
  },
  {
    title: "Rock the Block Live", category: "Concert", city: "Bengaluru", venue: "Phoenix Arena",
    daysAhead: 14, time: "19:00", price: 1499, totalSeats: 100, organizerIndex: 2, posterFile: "concert-2.jpg",
    description: "A night of guitar-led sets and emerging rock acts takes over Phoenix Arena. Arrive early to catch the opening bands and enjoy the venue's food and drink spaces.",
  },
  {
    title: "Unplugged Evenings", category: "Concert", city: "Mumbai", venue: "Blue Frog Hall",
    daysAhead: 18, time: "20:00", price: 999, totalSeats: 60, organizerIndex: 1, posterFile: "concert-2.jpg",
    description: "Settle in for intimate acoustic performances from a hand-picked line-up of independent musicians. The close-up stage and relaxed hall make this a warm evening for music fans.",
  },
  {
    title: "Sunset Beats Fest", category: "Concert", city: "Goa", venue: "Vagator Open Grounds",
    daysAhead: 25, time: "17:00", price: 2499, totalSeats: 120, organizerIndex: 2, posterFile: "concert-1.jpg",
    description: "Celebrate the golden hour with electronic and live acts at Vagator Open Grounds. The festival pairs a coastal sunset with food kiosks and an energetic outdoor dance floor.",
  },
  {
    title: "Stand-Up Saturday", category: "Comedy", city: "Delhi", venue: "Laugh Factory Studio",
    daysAhead: 7, time: "20:00", price: 499, totalSeats: 50, organizerIndex: 1, posterFile: "comedy-1.jpg",
    featured: true,
    description: "A rotating line-up of Delhi comics brings fresh stories and sharp observations to an intimate studio stage. Settle in for a lively Saturday show with plenty of audience interaction.",
  },
  {
    title: "Open Mic Laughs", category: "Comedy", city: "Pune", venue: "The Comedy Loft",
    daysAhead: 12, time: "19:30", price: 299, totalSeats: 40, organizerIndex: 2, posterFile: "comedy-1.jpg",
    description: "Discover new voices and local favourites at this relaxed Pune open mic. Every set is different, making it a fun evening for anyone who enjoys live comedy.",
  },
  {
    title: "Late Night Laughter Club", category: "Comedy", city: "Hyderabad", venue: "Jubilee Hall",
    daysAhead: 21, time: "21:00", price: 599, totalSeats: 50, organizerIndex: 1, posterFile: "comedy-1.jpg",
    description: "Hyderabad comedians take the stage for a late-night mix of stories, crowd work and punchlines. The show is designed for adults and includes a short interval between sets.",
  },
  {
    title: "Midnight Movie Marathon", category: "Movie", city: "Hyderabad", venue: "Cineplex Screen 1",
    daysAhead: 9, time: "22:30", price: 399, totalSeats: 80, organizerIndex: 2, posterFile: "movie-1.jpg",
    description: "Settle into a late-night cinema experience with a curated double feature and interval snacks. The programme celebrates the big-screen atmosphere without revealing the night's surprises.",
  },
  {
    title: "Premiere Night Screening", category: "Movie", city: "Mumbai", venue: "Grand Cinema Hall",
    daysAhead: 16, time: "20:30", price: 499, totalSeats: 80, organizerIndex: 1, posterFile: "movie-1.jpg",
    description: "Enjoy a special premiere-style screening in a classic cinema setting, complete with a welcome reception before showtime. Doors open early for photos and refreshments in the foyer.",
  },
  {
    title: "Pottery & Chill Workshop", category: "Workshop", city: "Jaipur", venue: "Clay Studio Collective",
    daysAhead: 8, time: "11:00", price: 799, totalSeats: 30, organizerIndex: 2, posterFile: "workshop-1.jpg",
    description: "Learn the basics of hand-building clay with guidance from a local ceramic artist. All materials are provided, and participants can take their finished piece home after it is fired.",
  },
  {
    title: "Creative Clay Weekend", category: "Workshop", city: "Delhi", venue: "Art House Studio",
    daysAhead: 20, time: "10:30", price: 899, totalSeats: 30, organizerIndex: 1, posterFile: "workshop-1.jpg",
    description: "Spend a creative morning shaping clay and experimenting with simple surface textures. The small-group session includes tools, materials and a short demonstration for beginners.",
  },
  {
    title: "Night Cricket League Finale", category: "Sports", city: "Ahmedabad", venue: "Riverfront Stadium",
    daysAhead: 30, time: "19:00", price: 1299, totalSeats: 120, organizerIndex: 2, posterFile: "sports-1.jpg",
    description: "Watch the city league's final under the lights, with fan activities and food stalls open before the match. Gates open well ahead of the first ball so supporters can find their seats.",
  },
  {
    title: "Stadium Fan Fest", category: "Sports", city: "Kolkata", venue: "Salt Lake Fan Arena",
    daysAhead: 35, time: "18:00", price: 699, totalSeats: 100, organizerIndex: 1, posterFile: "sports-1.jpg",
    description: "A family-friendly evening of cricket challenges, supporter games and live entertainment brings fans together in Kolkata. The ticket includes access to the activity zones and viewing areas.",
  },
];

const demoBookings = [
  { eventIndex: 0, userIndex: 3, start: 0, count: 34 },
  { eventIndex: 0, userIndex: 4, start: 34, count: 34 },
  { eventIndex: 0, userIndex: 5, start: 68, count: 34 },
  { eventIndex: 4, userIndex: 3, start: 0, count: 43 },
  { eventIndex: 1, userIndex: 4, start: 0, count: 2 },
  { eventIndex: 5, userIndex: 5, start: 0, count: 2 },
  { eventIndex: 11, userIndex: 3, start: 0, count: 2 },
];

const createEventDate = (daysAhead, time) => {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const [hour, minute] = time.split(":").map(Number);
  date.setHours(hour, minute, 0, 0);
  return date;
};

const runSeed = async () => {
  await connectDB();
  await Booking.deleteMany({});
  await AuditLog.deleteMany({});
  await Event.deleteMany({});
  await User.deleteMany({});

  const password = await bcrypt.hash(demoPassword, 10);
  const users = await User.insertMany(accounts.map((account) => ({ ...account, password })));

  const events = [];
  for (const seed of eventSeeds) {
    const organizer = users[seed.organizerIndex];
    const event = await Event.create({
      title: seed.title,
      description: seed.description,
      category: seed.category,
      city: seed.city,
      venue: seed.venue,
      date: createEventDate(seed.daysAhead, seed.time),
      price: seed.price,
      totalSeats: seed.totalSeats,
      posterUrl: `/images/events/${seed.posterFile}`,
      organizer: organizer._id,
      status: "upcoming",
      featured: Boolean(seed.featured),
      seats: generateSeats(seed.totalSeats),
    });
    events.push(event);
  }

  for (const item of demoBookings) {
    const event = events[item.eventIndex];
    const user = users[item.userIndex];
    const seats = event.seats.slice(item.start, item.start + item.count).map((seat) => seat.seatNumber);
    if (seats.length !== item.count) throw new Error(`Not enough seats for seeded booking on ${event.title}.`);

    seats.forEach((seatNumber) => {
      const seat = event.seats.find((eventSeat) => eventSeat.seatNumber === seatNumber);
      seat.status = "booked";
    });
    await event.save();

    await Booking.create({
      user: user._id,
      event: event._id,
      seats,
      totalAmount: event.price * seats.length,
      status: "confirmed",
      bookingCode: `TP-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
    });
  }

  console.log(`\n${BRAND_NAME} demo accounts (password for all: ${demoPassword})`);
  accounts.forEach(({ name, email, role }) => console.log(`${role.padEnd(9)} ${name}: ${email}`));
  console.log(`Seeded 13 events and ${demoBookings.length} confirmed bookings.`);
};

runSeed()
  .catch((error) => {
    console.error(`${BRAND_NAME} seed failed:`, error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
