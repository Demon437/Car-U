# Backend README

## Overview
This backend is the REST API server for the United Motors car management platform. It is responsible for authentication, car inventory management, sell request processing, sales and purchase tracking, expenses, file uploads, invoices, and admin workflows.

The backend is built with:
- Node.js
- Express
- MongoDB with Mongoose
- JWT authentication
- Cloudinary for file/media uploads
- Nodemailer for password reset email delivery

## Purpose
This API provides the data and business logic for the frontend application, including:
- Public buyer-facing car search and listings
- Public sell request submissions with image/video uploads
- Admin login and dashboard operations
- Admin management of sell requests, inventory, sales, purchase payments, history, expenses, and documents
- File upload and storage in Cloudinary

## Folder Structure
```
backend/
├── package.json
├── server.js
├── db.js
├── README.md
├── scripts/
│   ├── createAdmin.js
│   ├── addTestVideos.js
│   └── fixHistoryData.js
├── src/
│   ├── app.js
│   ├── config/
│   │   └── cloudinary.js
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   └── routes/
```

## Important Files
- `server.js` — application entry point, Express server creation, CORS settings, route mounting, and request timeout.
- `db.js` — MongoDB connection helper.
- `src/app.js` — core Express app configuration and public route mounting.
- `src/config/cloudinary.js` — Cloudinary SDK initialization.
- `src/middleware/auth.js` — JWT authorization middleware for protected routes.
- `src/middleware/upload.js` — Multer + Cloudinary upload middleware for images, videos, and PDFs.
- `src/routes/adminRoutes.js` — admin-specific API routes.
- `src/routes/carRoutes.js` — public car browsing routes.
- `src/routes/sellRoutes.js` — sell request submission route.
- `src/routes/uploadRoutes.js` — file upload route.
- `src/routes/expenseRoutes.js` — expense management routes.
- `src/routes/userRoutes.js` — user utility routes.
- `scripts/createAdmin.js` — create/reset initial admin account.

## Installation
```bash
cd backend
npm install
```

## Environment Variables
Create a `.env` file in the `backend/` folder with the following required values:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_here
JWT_EXPIRE=7d
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
EMAIL_USER=your_email@example.com
EMAIL_PASS=your_email_password_or_app_password
FRONTEND_URL=https://your-frontend-url.com
```

### Explanation
- `PORT`: HTTP port for the backend server.
- `MONGO_URI`: MongoDB connection string.
- `JWT_SECRET`: secret key used for signing and verifying JWT tokens.
- `JWT_EXPIRE`: token expiration duration (default is `7d`).
- `CLOUDINARY_*`: Cloudinary credentials used for media uploads.
- `EMAIL_USER`, `EMAIL_PASS`: SMTP credentials for sending password reset emails.
- `FRONTEND_URL`: frontend base URL used when generating password reset links.

## Run Commands
- `npm run start` — start the backend with Node.
- `npm run dev` — start the backend with `nodemon` for hot reloading.
- `npm run create-admin` — create or reset the default admin account.

## Default Admin Account
The `scripts/createAdmin.js` script creates a default admin user with:
- Email: `superadmin@cars.com`
- Password: `super123`

Use this account for initial setup and login.

## CORS Settings
The server allows requests from the following origins:
- `http://localhost:8081`
- `http://localhost:3000`
- `http://localhost:5173`
- `https://unitedmotorsindia.com`
- `https://www.unitedmotorsindia.com`

CORS is configured to allow standard HTTP methods and credentials.

## Request Timeout
The backend extends the server timeout to 5 minutes to support large uploads, invoice generation, and complex operations:
```js
server.setTimeout(5 * 60 * 1000);
```

## API Endpoints
### Admin Routes (`/api/admin`)
#### Authentication
- `POST /api/admin/login` — authenticate admin and return JWT.
  - Body: `{ email, password }`
- `POST /api/admin/forgot-password` — request password reset link.
  - Body: `{ email }`
- `POST /api/admin/reset-password/:token` — reset password using token.
  - Body: `{ password }`

#### Dashboard and Admin Data
- `GET /api/admin/dashboard-stats` — protected dashboard metrics.

#### Sell Request Flow
- `GET /api/admin/sell-requests` — protected list of pending sell requests.
- `PUT /api/admin/approve/:id` — protected approve a sell request.
- `PUT /api/admin/reject/:id` — protected reject a sell request.
- `PUT /api/admin/sell-requests/:id` — protected update request with media uploads.
- `PUT /api/admin/update-settlement/:id` — protected update settlement data.

#### Purchase Payments
- `POST /api/admin/purchase-payments/:purchaseId` — add purchase payment.
- `GET /api/admin/purchase-payments/:purchaseId` — get purchase payments.
- `GET /api/admin/purchase-payments/:purchaseId/:paymentIndex` — get purchase payment invoice.

#### Inventory and Cars
- `POST /api/admin/offline-car` — add an offline car entry with media.
- `GET /api/admin/cars` — list live cars.
- `PUT /api/admin/mark-sold/:carId` — mark a car sold and attach buyer documents.

#### Sales and Invoices
- `GET /api/admin/sales` — list all sales.
- `POST /api/admin/sales/:saleId/payments` — add a payment to a sale.
- `GET /api/admin/sales/:saleId` — get sale details.
- `GET /api/admin/payments/:paymentId` — get payment invoice.
- `GET /api/admin/payments/:paymentId/pdf` — get payment invoice PDF.
- `GET /api/admin/payments/:paymentId/pdf-cloudinary` — get payment invoice PDF Cloudinary URL.
- `GET /api/admin/sales/:saleId/final-invoice` — get final sales invoice.
- `GET /api/admin/purchase/:id/final-invoice` — get final purchase invoice.

#### History and Documents
- `GET /api/admin/history` — get full history records.
- `GET /api/admin/buyer-details` — get buyer details list.
- `GET /api/admin/sell-requests/:id` — get single sell request details.
- `GET /api/admin/approved` — get approved requests.
- `GET /api/admin/rejected` — get rejected requests.
- `GET /api/admin/live-cars` — get live car details.
- `GET /api/admin/expense-options` — get expense option types.
- `GET /api/admin/document-options` — get document option list.
- `GET /api/admin/seller-documents` — get seller documents list.
- `GET /api/admin/buyer-documents` — get buyer documents list.
- `DELETE /api/admin/seller-documents/:sellRequestId` — delete seller document.
- `PUT /api/admin/seller-documents/:sellRequestId` — update seller documents.
- `PUT /api/admin/buyer-documents/:carId` — update buyer documents.
- `GET /api/admin/sales/:saleId/final-invoice-pdf` — get final invoice PDF.
- `GET /api/admin/sales/:saleId/final-invoice-pdf-cloudinary` — get final invoice PDF Cloudinary URL.

### Car Routes (`/api/cars`)
- `GET /api/cars/search` — search cars using query parameters.
- `GET /api/cars/filter` — filter cars by type, budget, or criteria.
- `GET /api/cars/featured` — get featured car list.
- `GET /api/cars` — get all cars for buyers.
- `GET /api/cars/:id` — get a single car by ID.

### Sell Routes (`/api/sell`)
- `POST /api/sell` — submit a sell request.
  - Supports multi-file uploads: images, RC image, videos.

### Upload Routes (`/api/upload`)
- `POST /api/upload` — upload a single file to Cloudinary.
  - Body: multipart/form-data with field `file`
  - Returns Cloudinary URL.

### Expense Routes (`/api/expenses`)
- `POST /api/expenses` — create an expense record.
- `GET /api/expenses` — get all expenses.
- `DELETE /api/expenses/:id` — delete an expense.

### User Routes (`/api/users`)
- `POST /api/users/add` — add a new user.
- `GET /api/users` — list all users.

## File Upload Behavior
Uploads are handled with Cloudinary via `multer-storage-cloudinary`.
- Allowed file types: image, video, PDF
- Maximum file size: 20 MB per file
- Maximum files per request: 20
- Files are stored in Cloudinary under `car-dealership` folder

## Authentication
Protected admin routes require an Authorization header:

```http
Authorization: Bearer <token>
```

Token creation is performed during login and validated using `JWT_SECRET`.

## Database
- MongoDB is used for data storage.
- Connection is configured in `db.js` using `process.env.MONGO_URI`.
- Mongoose models represent cars, requests, invoices, users, expenses, admins, history, and payments.

## Development Notes
- The backend uses CommonJS modules.
- The server uses Express 5.
- `nodemon` is configured for development hot reloading.
- The application is designed to support the frontend at `frontend/` via `/api` endpoints.

## Next Steps for Further Development
- Add API documentation via Swagger or Postman collection.
- Add validation middleware for request bodies.
- Add role-based authorization for admin vs employee operations.
- Add request rate limiting and security headers.
- Add centralized error handling.
- Add tests for controllers and routes.
- Add Docker support and production deployment instructions.

## Troubleshooting
- If MongoDB connection fails, confirm `MONGO_URI` and network access.
- If login fails, verify `JWT_SECRET` and stored admin credentials.
- If uploads fail, verify Cloudinary environment variables.
- If password reset email fails, verify `EMAIL_USER` and `EMAIL_PASS`.

## Useful Commands
```bash
npm install
npm run dev
npm run start
npm run create-admin
```
