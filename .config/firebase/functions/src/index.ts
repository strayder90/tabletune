// TO BE USED ONCE I START PAYING AND THE BLAZE PLAN STARTS, IT IS DOCUMENTED IN A .ai/architecture/functions-deployment.md


// /**
//  * Table Tune — Cloud Functions
//  *
//  * Syncs user profile data to Firebase Auth custom claims on document writes.
//  * This reduces latency in Firestore security rules by replacing the Firestore
//  * get() lookup (in getUserRole() and getUserOrgId()) with request.auth.token lookups.
//  */
// import {onDocumentWritten} from 'firebase-functions/v2/firestore';
// import * as admin from 'firebase-admin';
//
// admin.initializeApp();
//
// /**
//  * Triggered on every write to users/{userId}.
//  * Syncs role, organizationId, venueId, isActive to Firebase Auth custom claims.
//  */
// export const syncUserClaims = onDocumentWritten('users/{userId}', async (event) => {
//     const userId = event.params.userId;
//     const afterData = event.data?.after?.data();
//
//     // No data after write (deletion) — clear custom claims
//     if (!afterData) {
//         try {
//             await admin.auth().setCustomUserClaims(userId, {});
//         } catch (error) {
//             console.error(`Failed to clear custom claims for user ${userId}:`, error);
//         }
//         return;
//     }
//
//     const {role, organizationId, venueId, isActive} = afterData;
//
//     if (!role || !organizationId) {
//         console.warn(
//             `User ${userId} missing required fields (role, organizationId). Skipping claims sync.`,
//         );
//         return;
//     }
//
//     try {
//         await admin.auth().setCustomUserClaims(userId, {
//             role,
//             organizationId,
//             venueId: venueId || null,
//             isActive: isActive ?? true,
//         });
//     } catch (error) {
//         console.error(`Failed to set custom claims for user ${userId}:`, error);
//     }
// });
