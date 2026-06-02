# Security App - Product Requirements Document

## 1. Introduction

### 1.1 What is the Security App?

The Security App is an Uber-like platform that connects customers with professional bodyguard services through licensed security companies. Just like Uber revolutionized transportation, this app will transform how people access personal security services in Africa and eventually worldwide.

### 1.2 How It Works

**Three Main Users:**
1. **Customers** - People who need security/bodyguards
2. **Security Companies** - Licensed companies that manage and provide bodyguards
3. **Bodyguards** - Professional security personnel who protect customers

**Simple Process:**
- Customer opens app → Selects service type → Security company accepts → Company assigns bodyguard → Customer gets protected → Service ends → Payment processed

### 1.3 Market Opportunity

- African private security market: **$11.4 Billion** (growing to $21.1 Billion by 2030)
- Nigeria alone has **2.7 million private security officers**
- Current problem: No easy way to book security services on-demand
- Our solution: First mobile app for instant bodyguard booking in Africa

### 1.4 Business Model

- Platform charges **20-30% commission** on each booking
- Security companies set their own hourly rates
- Customers pay through the app
- Revenue shared between platform and security company

---

## 2. Platform Components

### 2.1 Customer Mobile App

- **Platform:** iOS and Android
- **Users:** Anyone needing security services
- **Purpose:** Book bodyguards, track location, communicate, make payments

### 2.2 Security Company Web Portal

- **Platform:** Website (Desktop)
- **Users:** Security company owners and managers
- **Purpose:** Manage bodyguards, accept bookings, monitor operations, track revenue

### 2.3 Bodyguard Mobile App

- **Platform:** iOS and Android
- **Users:** Bodyguards working for security companies
- **Purpose:** Receive assignments, navigate, communicate with customers

### 2.4 Super Admin Panel

- **Platform:** Website (Desktop)
- **Users:** Platform administrators
- **Purpose:** Manage all companies, users, monitor platform, handle disputes

---

## 3. Customer App - Complete Features

### 3.1 Getting Started

**Registration & Login**
- Sign up with phone number or email
- Verify phone with OTP code
- Add profile photo and basic details
- Set emergency contacts
- Add payment method
- Login with Face ID/Fingerprint (after first login)

**User Profile**
- Personal information (Name, Photo, Phone, Email)
- Emergency contacts
- Saved addresses (Home, Work, Favorite locations)
- Payment methods management
- Language preferences
- Notification settings

---

### 3.2 Booking Security Services

**Service Selection - Three Main Types:**

**Type 1: BASIC**
- 1 single bodyguard
- Unarmed (no weapons)
- Regular car (sedan)
- For: Simple escort, shopping, casual events
- Example: “Need someone to accompany me to market”

**Type 2: STANDARD**
- 2-3 bodyguards with team leader
- Armed with pistols (concealed)
- SUV or premium vehicle
- For: Business meetings, important events, VIP protection
- Example: “Executive needs protection for business conference”

**Type 3: PREMIUM (VIP Convoy)**
- 5+ bodyguards with team leader
- Armed with AK-47 (visible security)
- 2 vehicles (Main SUV + Armed escort vehicle behind)
- For: High-risk situations, celebrity protection, political figures
- Example: “VIP needs maximum security with armed convoy”

**Customization Options:**

**Choose Number of Bodyguards:**
- 1 bodyguard (Basic)
- 3 bodyguards (Standard)
- 5+ bodyguards (Premium/VIP)

**Choose Weapon Type:**
- No weapons (Unarmed)
- Pistol (Concealed carry)
- Full armed detail with AK-47 (Convoy only)

**Choose Vehicle Type:**
Security companies will have multiple vehicles available:
- Standard Sedan (Toyota Camry, Honda Accord)
- SUV (Toyota Land Cruiser, Range Rover)
- Luxury Vehicle (Mercedes S-Class, BMW 7 Series)
- Armored Vehicle (Special request)
- Convoy Setup (2 vehicles - Main + Support)

**Duration Selection:**
- Per Hour (Minimum 2 hours)
- Half Day (4-6 hours)
- Full Day (8-12 hours)
- Weekly
- Monthly
- Custom duration

**Booking Type:**

**Immediate Booking (Book Now)**
- Request bodyguard immediately
- System finds nearest available guard
- Get security within 10-30 minutes
- For urgent needs

**Scheduled Booking (Book Later)**
- Book hours in advance
- Book days in advance
- Book weeks in advance
- Set specific date and time
- Good for planned events, meetings, travel

---

### 3.3 Browsing & Selection

**Browse Security Companies**
- View list of verified companies in your area
- See company ratings (out of 5 stars)
- Read customer reviews
- View company information:
- Years in business
- Number of bodyguards available
- Service areas covered
- Certifications and licenses
- Available vehicle types
- Starting hourly rates
- Response time
- Completed assignments

**Price Transparency**
- See estimated cost before booking
- Hourly rate shown clearly
- No hidden fees
- Price breakdown:
- Base rate (set by company)
- Duration charges
- Vehicle charges (if applicable)
- Platform service fee
- Total estimated cost

**Company Filters**
- Filter by price range
- Sort by rating, distance, price
- View availability status

---

### 3.4 Request & Assignment

**Submit Booking Request**
1. Choose service type
2. Select company
3. Enter pickup location
4. Add destination 
5. Select date/time
6. Add special instructions
7. Review total cost
8. Confirm booking

**Company Response**
- Company receives notification
- Company reviews request
- Company accepts or declines
- If accepted, company assigns bodyguard
- Customer receives notification: “Bodyguard assigned”

**Bodyguard Details (Shown After Assignment)**
- Bodyguard photo
- Name
- Company name
- Rating
- Experience level
- Languages spoken
- Certifications
- Assigned vehicle details (make, model, color, license plate)
- Current location
- Estimated arrival time (ETA)

---

### 3.5 Real-Time Tracking

**Live GPS Tracking**
- See bodyguard’s exact location on map
- Watch them drive to pickup location
- Real-time movement updates
- Route they’re taking
- Current distance from you

**Status Updates**
Customer receives automatic notifications:
- “Booking confirmed”
- “Bodyguard assigned”
- “Bodyguard is on the way”
- “Bodyguard arriving in 2 minutes”
- “Bodyguard has arrived”
- “Service started”
- “Service in progress”
- “Service completed”

---

### 3.6 Communication Features

**Chat with Bodyguard**
- Text messaging inside app
- Send your exact location
- Share photos (parking spot, entrance, etc.)
- Chat history saved

**Voice Call with Bodyguard**
- Call directly from app
- No phone numbers exposed (privacy protected)
- Talk to team leader (if multiple guards)
- Clear audio quality
- Call during or before service

**Chat with Security Company**
- Message company support team
- Ask questions before booking
- Request special arrangements
- Report issues during service
- Get help with account/payment

---

### 3.7 During Service

**Active Service Dashboard**
- Timer showing service duration
- Bodyguard location visible
- Quick actions available:
- Call guard
- Message guard
- Emergency button
- End service early
- Add more time

**Multiple Destinations**
- Add stops during service
- Change destination mid-trip
- Bodyguard receives updated route

**Service Extensions**
- Need more time? Request extension
- Company approves/denies
- Price adjusted automatically
- Seamless continuation

---

### 3.8 Payment

**Payment Methods**
- Stripe, In-app etc.. (TBD)

**Payment Process**
- Payment hold when booking confirmed
- Charges calculated during service
- Auto-payment when service ends
- Invoice available in app

**Price Breakdown**
Customer sees clear breakdown:
- Service hours: 4 hours × $50/hour = $200
- Vehicle charge: SUV = $20
- Platform fee: $10
- **Total: $230**

**Payment History**
- View all past payments

---

### 3.10 After Service

**Rating & Review**
After each service, rate your experience:

**Rate the Company (1-5 stars)**
- Service quality
- Vehicle condition
- Response time
- Value for money
- Overall experience

**Write Review**
- Share detailed feedback
- Help other customers decide

**Public Reviews**
- Your review shown on company profile
- Helps improve service quality
- Build trust in community

---

### 3.11 Booking History

**View Past Bookings**
- Complete list of all services
- Date and time of each booking
- Service details (duration, cost, type)
- Bodyguard assigned
- Company used
- Total amount paid
- Ratings given

**Upcoming Bookings**
- See scheduled future services
- Edit upcoming bookings
- Cancel if needed
- Reminders before service

**Cancelled Bookings**
- History of cancelled services
- Cancellation reasons
- Refund status

---

### 3.12 Favorites & Quick Access

**Favorite Locations**
- Save frequently used addresses
- Quick select for pickup/dropoff
- Home, Work, Gym, etc.
- Reduce typing time

---

### 3.13 Notifications

**Push Notifications**
- Booking confirmations
- Assignment updates
- Bodyguard arriving soon
- Service started/ended
- Payment processed
- New messages from guard
- Promotions from companies
- Safety alerts

**In-App Notifications**
- Red badge for unread messages
- Service status updates
- Account activity
- Payment reminders

---

### 3.14 Help & Support

**FAQ Section**
- Common questions answered
- How to book
- Payment help
- Safety tips
- Account management

**Contact Support**
- Email support
- Phone support (if available)
- Submit support ticket
- Response within 24 hours

**Report Problem**
- Dispute charges

---

## 4. Security Company Portal - Complete Features

### 4.1 Company Registration & Setup

**Application Process**
1. Fill registration form online
2. Upload required documents:
- Business license
- Insurance certificate
- Tax registration
- Owner identification
- Security certifications
- Operating permits
3. Submit application
4. Wait for admin approval (24-48 hours)
5. Receive login credentials
6. Complete profile setup

**Company Profile Setup**
- Company name and logo upload
- Business description (about your company)
- Years in operation
- Service areas (cities/regions covered)
- Operating hours (24/7 or specific times)
- Contact information (phone, email, address)
- Certifications and licenses display
- Upload company photos (office, team, vehicles)
- Social media links

---

### 4.2 Login & User Management

**Portal Login**
- Company username and password
- Forgot password recovery

**Multi-User Access**
Company can create multiple accounts with different roles:

**Admin Role** (Full access)
- Manage everything
- Add/remove users
- Financial access
- System settings

**Manager Role** (Operations)
- Accept/assign bookings
- Manage bodyguards
- View operations dashboard
- Limited financial access

---

### 4.3 Vehicle Fleet Management

**Add New Vehicle**
For each vehicle, enter:
- Vehicle type (Sedan, SUV, Luxury, Armored)
- Make (Toyota, Mercedes, BMW, etc.)
- Model (Land Cruiser, S-Class, etc.)
- Year manufactured
- Color
- License plate number
- Seating capacity
- Vehicle features:
- Air conditioning
- Bulletproof/Armored
- GPS tracking
- Tinted windows
- Communication system
- Upload vehicle photos (front, side, interior)
- Registration documents

**Vehicle Categories**
Company can offer multiple vehicle types:
- **Economy:** Standard sedan (Toyota Camry)
- **Comfort:** Premium sedan (Honda Accord)
- **SUV:** Large SUV (Land Cruiser, Range Rover)
- **Luxury:** High-end vehicles (Mercedes S-Class, BMW 7 Series)
- **Armored:** Bulletproof vehicles
- **Convoy:** Multiple vehicles for VIP service

---

### 4.4 Bodyguard Management

**Register New Bodyguard**

**Personal Information:**
- Full name
- Profile photo (professional)
- Date of birth
- Gender
- Contact phone number
- Email address
- Home address
- Emergency contact

**Professional Details:**
- Security license number
- License expiry date
- Years of experience
- Specializations:
- Languages spoken

**Document Upload:**
- Government ID card
- Security license

**Create Bodyguard Login**
- Generate unique username
- Create secure password
- Assign bodyguard to app
- Activate app access

**Bodyguard Profile Settings**
- Guard can be armed or unarmed
- Assign default vehicle
- Set availability schedule
- Hourly rate (if individual pricing)
- Service areas assigned
- Skill tags

**View All Bodyguards**
Company sees complete list with:
- Photo and name
- Current location (if active)

**Replace/Reassign Bodyguards**
- Company can replace guard anytime during service
- Reassign booking to different guard
- Emergency replacement if guard unavailable
- Customer notified of replacement
- New guard receives all booking details

**Manage Bodyguard Status**
- Activate/Deactivate guards
- Update credentials
- Reset passwords

---

### 4.5 Incoming Booking Requests

**Request Notification**
When customer books, company receives instant notification:
- Dashboard popup

**Request Details Displayed:**
- Customer name and profile photo
- Service type requested (Basic/Standard/Premium)
- Number of bodyguards needed
- Armed or unarmed
- Vehicle type requested
- Pickup location (address + map view)
- Destination (if provided)
- Date and time
- Duration (hours)
- Special instructions from customer
- Estimated earnings (after commission)
- Distance to pickup location

**Accept or Decline**
- **Accept Button** - Take the booking
- **Decline Button** - Reject the booking
- Auto-decline timer (60 seconds to respond)
- If no response, request goes to next company

**Reasons to Decline:**
- No bodyguards available
- Outside service area
- Vehicle type not available
- Insufficient notice for scheduled booking
- High-risk situation

---

### 4.6 Bodyguard Assignment System

**After Accepting Booking:**

**Step 1: View Available Bodyguards**
System shows:
- Guards currently available
- Distance from pickup location
- Their ratings
- Their specializations
- Assigned vehicles

**Step 3: Assign to Single Guard (Basic Service)**
- Select bodyguard
- Confirm vehicle assignment
- Click “Assign”
- Guard receives notification instantly
- Guard must accept assignment

**Step 3: Assign Multiple Guards (Standard/Premium)**
For services requiring multiple bodyguards:
- Select 3 guards for Standard
- Select 5+ guards for Premium/Convoy
- **Designate Team Leader** (only leader gets customer contact)
- Assign vehicles to each guard
- Set convoy formation (lead vehicle + support)
- Click “Assign Team”
- All guards receive notification
- Team leader has primary communication

---

### 4.7 Live Operations Dashboard

**Real-Time Map View**
- Interactive map showing all active bodyguards
- Color-coded markers:
- Green = Available
- Blue = En route to pickup
- Orange = With customer (service active)
- Red = Emergency/Issue
- Click any marker to see guard details
- Track multiple assignments simultaneously

**Active Assignments Panel**
Shows all ongoing services:
- Customer name
- Bodyguard assigned
- Service status
- Time elapsed
- Current location
- Estimated completion time
- Current charges accumulating

**Assignment Status Tracking:**
- “Accepted” → Guard assigned
- “En Route” → Guard driving to pickup
- “Arrived” → Guard at pickup location
- “Started” → Customer on board, service active
- “In Progress” → Service ongoing
- “Completed” → Service finished

**Quick Actions**
For each active assignment:
- View full details
- Contact bodyguard
- Contact customer
- Replace bodyguard (emergency)

---

### 4.8 Communication Hub

**Chat with Customers**
- Receive customer messages
- Message history saved

**Chat with Bodyguards**
- Message any bodyguard individually
- Send instructions
- Provide booking updates
- Emergency communication
- Share important information

---

### 4.9 Pricing & Service Configuration

**Set Your Rates**
Company controls pricing:

**Hourly Rates by Service Type:**
- Basic (1 unarmed guard): $30/hour
- Standard (3 armed guards): $80/hour
- Premium/VIP (5+ guards convoy): $150/hour

**Vehicle Charges (Additional):**
- Sedan: +$5/hour
- SUV: +$15/hour
- Luxury: +$30/hour
- Armored: +$50/hour

**Availability Settings**
- Set operating hours (24/7 or custom)
- Mark days off/holidays
- Set maximum concurrent bookings
- Auto-accept vs manual approval

**Platform Commission**
- View commission rate (e.g., 25%)
- Calculate net earnings
- See breakdown per booking

---

### 4.10 Financial Management

**Revenue Dashboard**
Real-time financial overview:

**Today’s Earnings**
- Gross revenue: $2,500
- Platform commission: -$625
- Net earnings: $1,875
- Active bookings: 8
- Completed bookings: 15

**Weekly/Monthly/Yearly Views**
- Total revenue trends
- Average booking value
- Best performing days
- Peak hours
- Revenue by service type

**Earnings Breakdown**
- Per bodyguard earnings
- Per vehicle earnings
- Service type performance (Basic vs Premium)
- Customer type (new vs repeat)

**Transaction History**
- All completed bookings
- Payment status
- Pending payments
- Payment method used
- Refunds issued
- Date and time stamps

**Payout Management**
- Set bank account for payouts
- Weekly or monthly payout schedule
- View pending payouts
- Payout history

---

### 4.12 Rating & Reviews Management

**Company Rating Overview**
- Overall company rating (out of 5 stars)
- Total reviews received
- Rating breakdown (5-star, 4-star, etc.)
- Recent reviews

**Customer Reviews**
- Read all customer feedback
- View ratings per booking

---

### 4.13 Settings & Configuration

**Company Information**
- Update company details
- Change logo
- Edit description
- Update contact info
- Modify business hours

**User Account Management**
- Add new team members
- Assign roles and permissions
- Remove users
- Change passwords
- View login activity

**Payment Settings**
- Update bank details
- Change payout schedule
- Set tax information
- Manage payment methods

**Privacy & Security**
- Two-factor authentication
- Change password
- Login alerts
- Session timeout settings
- Data privacy settings

---

## 5. Bodyguard App - Complete Features

### 5.1 Getting Started

**Login (No Self-Registration)**
- Username provided by company
- Password provided by company
- Bodyguard cannot register independently
- Managed entirely by security company

**Profile View**
Bodyguard can view but NOT edit:
- Personal photo
- Full name
- License number
- Certifications
- Experience details
- Company name
- Assigned vehicle
- Languages
- Contact information

**All profile changes must be done by company through portal**

---

### 5.2 Availability & Status

**Online/Offline Toggle**
- Go Online = Available for assignments
- Go Offline = Not accepting work
- Break Mode = Temporarily unavailable
- Current status visible to company

**Shift Management**
- Clock in at shift start
- Clock out at shift end
- Break timers
- Total hours worked today

---

### 5.3 Receiving Assignments

**Assignment Notification**
When company assigns a booking:
- Phone rings/vibrates
- Loud notification sound
- Full-screen alert

**Assignment Details Shown:**
- Customer name and photo
- Customer rating
- Service type (Basic/Standard/Premium)
- Pickup location (address + map)
- Destination (if provided)
- Date and time
- Duration (hours)
- Special instructions
- Team information (if multiple guards)
- Role: Team Leader or Support Guard
- Assigned vehicle details
- Estimated earnings

**Accept or Decline**
- **Accept** - Take the assignment
- **Decline** - Reject with reason:
- Vehicle not ready
- Personal emergency
- Location too far
- Other reason
- 30-60 second timer to respond
- Auto-decline if no response

---

### 5.4 Assignment Management

**Active Assignment Dashboard**
Once accepted, guard sees:
- Customer information
- Service timer (time elapsed)
- Current earnings accumulating
- Navigation to pickup
- Customer contact options
- Service checklist

**Team Leader vs Regular Guard**

**If Team Leader:**
- Primary contact with customer
- Can chat/call customer
- Lead bodyguard profile shown to customer
- Coordinates with team members
- Uses GPS navigation
- Drives main vehicle

**If Support Guard (Convoy):**
- No direct customer contact
- Follows team leader
- Receives updates from leader
- Can chat with company
- Drives support vehicle

---

### 5.5 Navigation

**Built-in GPS Navigation**
- Turn-by-turn directions to pickup

---

### 5.6 Service Status Updates

**Update Status as Service Progresses:**
- “Accepted assignment” → Guard accepted
- “En route to pickup” → Driving to customer
- “Arrived at pickup” → Reached pickup location
- “Started service” → Customer in vehicle, service begun
- “In progress” → Actively providing security
- “Completed” → Service finished

**Automatic Tracking**
- GPS location sent automatically
- Company sees real-time location
- Customer tracks guard approaching

---

### 5.7 Customer Communication

**Chat with Customer**
(Only Team Leader can chat):
- Text messaging
- Send location/parking details
- Share photos (vehicle location, entrance, etc.)

**Call Customer**
(Only Team Leader can call):
- Voice call through app
- No personal phone numbers shared

**Customer Cannot Contact Support Guards**
- Only team leader communicates with customer
- Maintains single point of contact
- Reduces confusion
- Professional coordination

---

### 5.8 Company Communication

**Chat with Company**
All bodyguards can message company:
- Ask questions about assignment
- Request backup/support
- Report customer problems
- Get clarification on instructions
- Emergency assistance

**Receive Company Messages**
- Schedule changes

---

### 5.10 Earnings & Performance

**Earnings Dashboard**
- Today’s earnings: $180
- This week: $840
- This month: $3,200
- Pending payout: $1,500
- Next payout date: Friday

**Earnings Per Assignment**
- View payment for each completed service
- Breakdown: Base 
- Hours worked
- Date and time

**Performance Metrics**
- Customer ratings received
- Average rating (e.g., 4.8 out of 5)
- Total assignments completed
- Completion rate
- On-time arrival rate
- Performance badges earned