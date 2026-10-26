import Appointment from "../models/Appointment.js";
import User from "../models/User.js";

const DAY = 24 * 60 * 60 * 1000;
const ACTIVE = { $in: ["pending", "confirmed"] };

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

async function countByStatus(match) {
  const rows = await Appointment.aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]);
  const out = { pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
  for (const r of rows) out[r._id] = r.count;
  return out;
}

export async function getStats(req, res) {
  const { user } = req;
  const now = new Date();
  const today = startOfDay();

  if (user.role === "patient") {
    const [byStatus, upcoming, next] = await Promise.all([
      countByStatus({ patient: user._id }),
      Appointment.countDocuments({ patient: user._id, date: { $gte: now }, status: ACTIVE }),
      Appointment.findOne({ patient: user._id, date: { $gte: now }, status: ACTIVE })
        .populate("doctor", "name specialty")
        .sort({ date: 1 }),
    ]);
    return res.json({ role: "patient", byStatus, upcoming, next });
  }

  if (user.role === "doctor") {
    const [byStatus, todayCount, weekCount, patients] = await Promise.all([
      countByStatus({ doctor: user._id }),
      Appointment.countDocuments({ doctor: user._id, date: { $gte: today, $lt: new Date(+today + DAY) }, status: ACTIVE }),
      Appointment.countDocuments({ doctor: user._id, date: { $gte: now, $lt: new Date(+today + 7 * DAY) }, status: ACTIVE }),
      Appointment.distinct("patient", { doctor: user._id }),
    ]);
    return res.json({ role: "doctor", byStatus, today: todayCount, thisWeek: weekCount, patients: patients.length });
  }

  const weekAgo = new Date(+today - 6 * DAY);
  const [byStatus, roleRows, daily] = await Promise.all([
    countByStatus({}),
    User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
    Appointment.aggregate([
      { $match: { createdAt: { $gte: weekAgo } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
    ]),
  ]);

  const users = { patient: 0, doctor: 0, admin: 0 };
  for (const r of roleRows) users[r._id] = r.count;

  const dailyMap = Object.fromEntries(daily.map((d) => [d._id, d.count]));
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const key = new Date(+weekAgo + i * DAY).toISOString().slice(0, 10);
    return { date: key, count: dailyMap[key] || 0 };
  });

  res.json({ role: "admin", byStatus, users, last7Days });
}
