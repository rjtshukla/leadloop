/*
  sample-data.js — FAKE DEMO LEADS FOR TESTING.
  Every name, business and phone number here is MADE UP.
  Dates are worked out from today's date, so there are always some
  follow-ups due today, some overdue and some upcoming.
  You can wipe these any time from the Dashboard (and later from Backup).
*/

function buildSampleLeads() {
  const today = Utils.todayISO();

  // Each row: name, business, source, status, created (days ago), follow-up (days from today, or null), notes
  const rows = [
    ["Aarav Demo",     "Demo Sweets Corner",      "WhatsApp",   "New",        1,   0,   "Asked for price list on WhatsApp."],
    ["Priya Sample",   "Sample Beauty Salon",     "Instagram",  "Contacted",  4,   0,   "Wants a demo on Saturday."],
    ["Rohan Test",     "Test Fitness Studio",     "Google",     "Interested", 9,   -2,  "Comparing with another vendor."],
    ["Sneha Demo",     "Demo Boutique",           "Referral",   "New",        2,   1,   "Referred by an existing client."],
    ["Vikram Sample",  "Sample Auto Parts",       "Walk-in",    "Contacted",  12,  -5,  "Call after 5 pm only."],
    ["Ananya Test",    "Test Coaching Classes",   "Facebook",   "Interested", 15,  2,   "Needs quote for 3 branches."],
    ["Karan Demo",     "Demo Cafe",               "Instagram",  "Converted",  20,  null,"Paid for 6 months."],
    ["Meera Sample",   "Sample Dental Clinic",    "Website",    "Lost",       25,  null,"Budget too low this year."],
    ["Arjun Test",     "Test Real Estate",        "Phone call", "Contacted",  30,  -1,  "Send brochure PDF."],
    ["Ishita Demo",    "Demo Bakery",             "WhatsApp",   "Converted",  34,  null,"Happy customer, ask for referral."],
    ["Rahul Sample",   "Sample Electronics",      "Google",     "New",        3,   5,   "Enquired about annual plan."],
    ["Kavya Test",     "Test Yoga Centre",        "Instagram",  "Interested", 40,  0,   "Decision maker is her partner."],
    ["Aditya Demo",    "Demo Travels",            "Referral",   "Lost",       46,  null,"Went with a cheaper option."],
    ["Pooja Sample",   "Sample Tailoring",        "Walk-in",    "Converted",  52,  null,"Paid in cash."],
    ["Nikhil Test",    "Test Hardware Store",     "Facebook",   "Contacted",  58,  -9,  "Number busy twice."],
    ["Diya Demo",      "Demo Florist",            "Website",    "Interested", 64,  7,   "Wants WhatsApp integration."],
    ["Siddharth Sample","Sample Pharmacy",        "Google",     "Converted",  75,  null,"Upgraded to premium."],
    ["Tanvi Test",     "Test Interiors",          "Instagram",  "Lost",       83,  null,"Not responding."],
    ["Yash Demo",      "Demo Mobile Repair",      "WhatsApp",   "Converted",  96,  null,"Paid for 1 year."],
    ["Riya Sample",    "Sample Pet Shop",         "Referral",   "New",        6,   10,  "Call in the morning."],
    ["Manish Test",    "Test Printing Press",     "Phone call", "Converted",  110, null,"Long-term client."],
    ["Neha Demo",      "Demo Home Tutors",        "Facebook",   "Lost",       125, null,"Closed business."],
    ["Harsh Sample",   "Sample Catering",         "Website",    "Converted",  140, null,"Wedding season client."],
    ["Aisha Test",     "Test Spa & Wellness",     "Instagram",  "Interested", 155, 3,   "Follow up after festival."]
  ];

  return rows.map((r, i) => {
    const created = Utils.parseISODate(Utils.addDays(today, -r[4]));
    created.setHours(10 + (i % 8), (i * 7) % 60); // spread the times through the day
    return {
      id: "DEMO-" + String(i + 1).padStart(2, "0"),
      name: r[0],
      phone: "98765" + String(i + 1).padStart(5, "0"), // fake: 98765 00001, 98765 00002 ...
      business: r[1],
      source: r[2],
      status: r[3],
      createdAt: created.toISOString(),
      updatedAt: created.toISOString(),
      followUpDate: r[5] === null ? "" : Utils.addDays(today, r[5]),
      notes: r[6]
    };
  });
}
