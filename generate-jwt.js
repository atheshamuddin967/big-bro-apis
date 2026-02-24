#!/usr/bin/env node
'use strict';

// small helper CLI that prompts for a user id and mints a
// Supabase-style access token using the secret from the environment.

require('dotenv').config();
const jwt = require('jsonwebtoken');
const readline = require('readline');

// eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJiNjkxYTE4MS1jODk2LTRiYzUtOWRjOS1iMDQ1YzBlNDdmYmUiLCJyb2xlIjoiYXV0aGVudGljYXRlZCIsImV4cCI6MTc3MzcyNDU4NiwiaWF0IjoxNzcxOTI0NTg2fQ.JPoDblp1wP-hv3f7zKP_Mph078KbCbK_ujW3GOTDX0U
// b691a181-c896-4bc5-9dc9-b045c0e47fbe

// Random name arrays
const firstNames = [
  'James',
  'Mary',
  'John',
  'Patricia',
  'Robert',
  'Jennifer',
  'Michael',
  'Linda',
  'William',
  'Elizabeth',
  'David',
  'Barbara',
  'Richard',
  'Susan',
  'Joseph',
  'Jessica',
  'Thomas',
  'Sarah',
  'Charles',
  'Karen',
  'Christopher',
  'Nancy',
  'Daniel',
  'Lisa',
  'Matthew',
  'Betty',
  'Anthony',
  'Margaret',
  'Mark',
  'Sandra',
  'Donald',
  'Ashley',
  'Steven',
  'Kimberly',
  'Paul',
  'Emily',
  'Andrew',
  'Donna',
  'Joshua',
  'Michelle',
  'Kenneth',
  'Dorothy',
  'Kevin',
  'Carol',
  'Brian',
  'Amanda',
  'George',
  'Melissa',
  'Edward',
  'Deborah',
  'Ronald',
  'Stephanie',
  'Timothy',
  'Rebecca',
  'Jason',
  'Sharon',
  'Jeffrey',
  'Laura',
  'Ryan',
  'Cynthia',
  'Jacob',
  'Kathleen',
  'Gary',
  'Amy',
  'Nicholas',
  'Angela',
  'Eric',
  'Shirley',
  'Jonathan',
  'Anna',
  'Stephen',
  'Brenda',
  'Larry',
  'Pamela',
  'Justin',
  'Emma',
  'Scott',
  'Nicole',
  'Brandon',
  'Helen',
  'Benjamin',
  'Samantha',
  'Samuel',
  'Katherine',
  'Gregory',
  'Christine',
  'Frank',
  'Debra',
];

const lastNames = [
  'Smith',
  'Johnson',
  'Williams',
  'Brown',
  'Jones',
  'Garcia',
  'Miller',
  'Davis',
  'Rodriguez',
  'Martinez',
  'Hernandez',
  'Lopez',
  'Gonzalez',
  'Wilson',
  'Anderson',
  'Thomas',
  'Taylor',
  'Moore',
  'Jackson',
  'Martin',
  'Lee',
  'Perez',
  'Thompson',
  'White',
  'Harris',
  'Sanchez',
  'Clark',
  'Ramirez',
  'Lewis',
  'Robinson',
  'Walker',
  'Young',
  'Allen',
  'King',
  'Wright',
  'Scott',
  'Torres',
  'Nguyen',
  'Hill',
  'Flores',
  'Green',
  'Adams',
  'Nelson',
  'Baker',
  'Hall',
  'Rivera',
  'Campbell',
  'Mitchell',
  'Carter',
  'Roberts',
  'Gomez',
  'Phillips',
  'Evans',
  'Turner',
  'Diaz',
  'Parker',
  'Cruz',
  'Edwards',
  'Collins',
  'Reyes',
  'Stewart',
  'Morris',
  'Morales',
  'Murphy',
  'Cook',
  'Rogers',
  'Gutierrez',
  'Ortiz',
  'Morgan',
  'Cooper',
  'Peterson',
  'Bailey',
  'Reed',
  'Kelly',
  'Howard',
  'Ramos',
  'Kim',
  'Cox',
  'Ward',
  'Richardson',
  'Watson',
  'Brooks',
  'Chavez',
  'Wood',
  'James',
  'Bennett',
  'Gray',
  'Mendoza',
];

function getRandomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateRandomName() {
  const firstName = getRandomElement(firstNames);
  const lastName = getRandomElement(lastNames);
  return { firstName, lastName };
}

function generateEmail(firstName, lastName) {
  const domains = [
    'gmail.com',
    'yahoo.com',
    'outlook.com',
    'hotmail.com',
    'example.com',
  ];
  const domain = getRandomElement(domains);
  const randomNum = Math.floor(Math.random() * 1000);
  return `${firstName.toLowerCase()}.${lastName.toLowerCase()}${randomNum}@${domain}`;
}

// prefer the Supabase variable but fall back to a more generic name
const secret = process.env.SUPABASE_JWT_SECRET || process.env.JWT_SECRET;
if (!secret) {
  console.error(
    'Error: JWT secret not found in environment.\n' +
      'Make sure SUPABASE_JWT_SECRET (or JWT_SECRET) is set in your .env or shell.',
  );
  process.exit(1);
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question('Enter user id (sub) [press Enter for random UUID]: ', (userId) => {
  // Generate random UUID if not provided
  if (!userId) {
    userId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(
      /[xy]/g,
      function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      },
    );
    console.log(`Generated random UUID: ${userId}`);
  }

  // Generate random name and email
  const { firstName, lastName } = generateRandomName();
  const email = generateEmail(firstName, lastName);
  const fullName = `${firstName} ${lastName}`;

  const payload = {
    sub: userId,
    email: email,
    role: 'authenticated',
    user_metadata: {
      full_name: fullName,
      name: fullName,
      first_name: firstName,
      last_name: lastName,
    },
    app_metadata: {
      role: 'USER',
    },
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30, // valid for 30 days
    iat: Math.floor(Date.now() / 1000),
  };

  const token = jwt.sign(payload, secret, { algorithm: 'HS256' });
  console.log('\nGenerated User Details:');
  console.log(`  First Name: ${firstName}`);
  console.log(`  Last Name: ${lastName}`);
  console.log(`  Email: ${email}`);
  console.log(`  Full Name: ${fullName}`);
  console.log(`  User ID: ${userId}`);
  console.log('\nGenerated JWT:');
  console.log(token);
  console.log('\nPayload:');
  console.log(JSON.stringify(payload, null, 2));
  rl.close();
});
