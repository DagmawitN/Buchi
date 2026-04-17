const express = require('express');
const axios = require('axios');
const { Pet, Customer, Adoption } = require('../models');
const multer = require('multer');
const path = require('path');
const router = express.Router();

// Configure multer for pet photos
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// POST /api/create_pet
router.post('/create_pet', upload.array('Photo', 10), async (req, res) => {
  try {
    const { type, gender, size, age, good_with_children } = req.body;

    if (!type || !gender || !size || !age) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Handle uploaded photos
    const photos = req.files ? req.files.map(file => `/uploads/${file.filename}`) : [];

    const pet = await Pet.create({
      name: req.body.name || `${type} ${gender}`, // Generate name if not provided
      type: type.toLowerCase(),
      gender: gender.toLowerCase(),
      size: size.toLowerCase(),
      age: age.toLowerCase(),
      good_with_children: good_with_children === 'true' || good_with_children === true,
      photos,
    });

    res.status(201).json({
      status: 'success',
      pet_id: pet.id.toString()
    });
  } catch (error) {
    console.error('Error creating pet:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/get_pets
router.get('/get_pets', async (req, res) => {
  try {
    const { type, gender, size, age, good_with_children, limit = 10 } = req.query;

    const limitNum = parseInt(limit);
    const localLimit = Math.ceil(limitNum / 2); // Prefer local pets
    const apiLimit = limitNum - localLimit;

    // Build where clause for local pets
    const whereClause = {};
    if (type) whereClause.type = type.toLowerCase();
    if (gender) whereClause.gender = gender.toLowerCase();
    if (size) whereClause.size = size.toLowerCase();
    if (age) whereClause.age = age.toLowerCase();
    if (good_with_children !== undefined) whereClause.good_with_children = good_with_children === 'true';

    // Get local pets
    const localPets = await Pet.findAll({
      where: whereClause,
      limit: localLimit,
      order: [['createdAt', 'DESC']],
    });

    // Get pets from The Dog API
    let apiPets = [];
    try {
      if (!type || type.toLowerCase() === 'dog') {
        const response = await axios.get(`${process.env.DOG_API_URL}/breeds`, {
          headers: {
            'x-api-key': process.env.DOG_API_KEY,
          },
          params: {
            limit: 100,
          },
        });

        const matchingBreeds = response.data
          .filter(breed => {
            if (size) {
              const sizeValue = size.toLowerCase();
              const height = breed.height?.metric?.split(' - ').map(Number);
              if (height && height.length === 2) {
                const avg = (height[0] + height[1]) / 2;
                if (sizeValue === 'small' && avg > 20) return false;
                if (sizeValue === 'medium' && (avg < 15 || avg > 25)) return false;
                if (sizeValue === 'large' && avg < 25) return false;
              }
            }
            if (good_with_children !== undefined) {
              const wantsKids = good_with_children === 'true' || good_with_children === true;
              const temperament = breed.temperament?.toLowerCase() || '';
              if (wantsKids && !temperament.includes('child') && !temperament.includes('children')) return false;
            }
            return true;
          })
          .slice(0, apiLimit);

        apiPets = matchingBreeds.map(breed => {
          const sizeLabel = (() => {
            const height = breed.height?.metric?.split(' - ').map(Number);
            if (height && height.length === 2) {
              const avg = (height[0] + height[1]) / 2;
              if (avg <= 15) return 'small';
              if (avg <= 25) return 'medium';
            }
            return 'large';
          })();

          return {
            pet_id: `dogapi_${breed.id}`,
            source: 'dogapi',
            type: 'dog',
            gender: 'unknown',
            size: sizeLabel,
            age: 'adult',
            good_with_children: breed.temperament?.toLowerCase().includes('child') || breed.temperament?.toLowerCase().includes('children') || false,
            photos: breed.image?.url ? [breed.image.url] : [],
          };
        });
      }
    } catch (apiError) {
      console.error('Error fetching from The Dog API:', apiError.message);
      // Continue without API pets
    }

    // Combine results - local first
    const allPets = [
      ...localPets.map(pet => ({
        pet_id: pet.id.toString(),
        source: 'local',
        type: pet.type,
        gender: pet.gender,
        size: pet.size,
        age: pet.age,
        good_with_children: pet.good_with_children,
        photos: pet.photos || [],
      })),
      ...apiPets
    ];

    res.json({
      status: 'success',
      pets: allPets.slice(0, limitNum) // Ensure we don't exceed limit
    });
  } catch (error) {
    console.error('Error getting pets:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;