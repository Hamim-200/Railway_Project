import { Router } from "express";

import { requireRole } from "../../middleware/require-role.ts";
import bookingController from "./booking.controller.ts";
import { bookingsCollection } from "./booking.model.ts";

export const bookingRouter = Router();

// PERM-004: only an authenticated Passenger may submit a booking. Staff
// cannot create bookings (BINV-018).
bookingRouter.post(
  "/",
  requireRole("PASSENGER"),
  bookingController.createBooking
);

// A Passenger sees only their own bookings; Staff see all bookings. Ownership
// is scoped by the booking service from the session, never from the query.
bookingRouter.get(
  "/",
  requireRole("PASSENGER", "OPERATOR", "ADMIN"),
  bookingController.listBookings
);

// Staff load every booking for one train. The existing list handler validates
// the id, pagination, and session, and only reads the bookings collection.
bookingRouter.get(
  "/train/:trainId",
  requireRole("OPERATOR", "ADMIN"),
  bookingController.listBookings
);

// bookingRouter.get('/agg', requireRole('ADMIN'), async (req, res) => {
//   // const pipeline = [
//   //   {
//   //     $match: {
//   //       status: 'CONFIRMED'
//   //     }
//   //   }, 
//   //   {
//   //     $sort: {
//   //       createdAt: -1
//   //     }
//   //   },
//   //   {
//   //     $project: {
//   //       _id: 0,
//   //       status: 1,
//   //       quantity: 1, 
//   //       createdAt: 1
//   //     }
//   //   },
//   //   {
//   //     $skip: 5
//   //   },
//   //   {
//   //     $limit: 5
//   //   }
//   // ]


//   // const pipeline = [
//   //   {
//   //     $group: {
//   //       _id: '$status',
//   //       totalBookings: {
//   //         $sum: 1
//   //       },
//   //       totalPassengers: {
//   //         $sum: '$quantity'
//   //       }
//   //     }
//   //   }
//   // ]


//   const pipeline = [
//     {
//       $addFields: {
//         userObjectId: {
//           $toObjectId: '$userId'
//         }
//       }
//     },

//     {
//       $lookup: {
//         from: 'user',
//         localField: 'userObjectId',
//         foreignField: '_id',
//         as: 'user'
//       }
//     },
//     {
//       $unwind: '$user'
//     },
//     {
//       $addFields: {
//         trainObjectId: {
//           $toString: '$trainId'
//         }
//       }
//     },
//     {
//       $lookup: {
//         from: 'trains',
//         localField: 'trainObjectId',
//         foreignField: '_id',
//         as: 'train'
//       }
//     },
//     {
//       $unwind: '$train'
//     },
//     {
//       $project: {
//         _id: 1,
//         userId: 1,
//         userName: '$user.name',
//         trainId: 1,
//         trainObjectId: 1,
//         providerTransactionId: 1,
//         status: 1,
//         quantity: 1,
//         tickets: 1,
//         totalPaid: 1,
//         bookingReference: 1,
//         paymentSucceededAt: 1,
//         confirmedAt: 1,
//         refundNotice: 1,
//         createdAt: 1,
//         updatedAt: 1,
//         trainName: '$train.name'
//       }
//     }
//   ];


//   const result = await bookingsCollection.aggregate(pipeline).toArray();
//   // const result = await bookingsCollection.find().toArray();
//   res.send(result);
// })




// A Passenger may read only their own booking; Staff may read any booking.
// Ownership is enforced by the booking service, not the route.
bookingRouter.get(
  "/:bookingId",
  requireRole("PASSENGER", "OPERATOR", "ADMIN"),
  bookingController.getBooking
);

