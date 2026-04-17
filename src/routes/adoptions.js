const express = require('express');
const { Adoption, Pet, Customer } = require('../models');
const router = express.Router();

// POST /api/adopt
router.post('/adopt', async (req, res) => {
  try {
    const { customer_id, pet_id } = req.body;

    if (!customer_id || !pet_id) {
      return res.status(400).json({ error: 'Customer ID and Pet ID are required' });
    }

    // Check if pet exists and is not adopted
    const pet = await Pet.findByPk(pet_id);
    if (!pet) {
      return res.status(404).json({ error: 'Pet not found' });
    }
    if (pet.is_adopted) {
      return res.status(400).json({ error: 'Pet is already adopted' });
    }

    // Check if customer exists
    const customer = await Customer.findByPk(customer_id);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Create adoption request
    const adoption = await Adoption.create({
      customer_id,
      pet_id,
      status: 'pending',
    });

    res.status(201).json({
      status: 'success',
      adoption_id: adoption.id.toString()
    });
  } catch (error) {
    console.error('Error creating adoption:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/get_adoption_requests
router.get('/get_adoption_requests', async (req, res) => {
  try {
    const { from_date, to_date } = req.query;

    const whereClause = {};
    if (from_date && to_date) {
      whereClause.createdAt = {
        [require('sequelize').Op.between]: [new Date(from_date), new Date(to_date)]
      };
    }

    const adoptions = await Adoption.findAll({
      where: whereClause,
      include: [
        {
          model: Pet,
          attributes: ['id', 'type', 'gender', 'size', 'age', 'good_with_children'],
        },
        {
          model: Customer,
          attributes: ['id', 'name', 'phone'],
        },
      ],
      order: [['createdAt', 'ASC']], // Oldest first as per spec
    });

    const data = adoptions.map(adoption => ({
      customer_id: adoption.customer_id.toString(),
      customer_phone: adoption.Customer.phone,
      customer_name: adoption.Customer.name,
      pet_id: adoption.pet_id.toString(),
      type: adoption.Pet.type,
      gender: adoption.Pet.gender,
      size: adoption.Pet.size,
      age: adoption.Pet.age,
      good_with_children: adoption.Pet.good_with_children,
    }));

    res.json({
      status: 'success',
      data,
    });
  } catch (error) {
    console.error('Error getting adoption requests:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Bonus: GET /api/report
router.get('/report', async (req, res) => {
  try {
    // Count total pets
    const totalPets = await Pet.count();

    // Count adopted pets
    const adoptedPets = await Pet.count({ where: { is_adopted: true } });

    // Count dogs vs cats
    const dogs = await Pet.count({ where: { type: 'dog' } });
    const cats = await Pet.count({ where: { type: 'cat' } });

    // Adoption requests by status
    const pendingAdoptions = await Adoption.count({ where: { status: 'pending' } });
    const approvedAdoptions = await Adoption.count({ where: { status: 'approved' } });
    const rejectedAdoptions = await Adoption.count({ where: { status: 'rejected' } });

    res.json({
      report: {
        total_pets: totalPets,
        adopted_pets: adoptedPets,
        available_pets: totalPets - adoptedPets,
        dogs,
        cats,
        adoption_requests: {
          pending: pendingAdoptions,
          approved: approvedAdoptions,
          rejected: rejectedAdoptions,
        },
      },
    });
  } catch (error) {
    console.error('Error generating report:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;