const express = require('express');
const { Customer } = require('../models');
const router = express.Router();

// POST /api/add_customer
router.post('/add_customer', async (req, res) => {
  try {
    const { name, phone } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ error: 'Name and phone are required' });
    }

    // Check if customer with this phone already exists
    let customer = await Customer.findOne({ where: { phone } });

    if (customer) {
      // Return existing customer
      return res.status(200).json({
        status: 'success',
        customer_id: customer.id.toString()
      });
    }

    // Create new customer
    customer = await Customer.create({
      name,
      phone,
    });

    res.status(201).json({
      status: 'success',
      customer_id: customer.id.toString()
    });
  } catch (error) {
    console.error('Error adding customer:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;