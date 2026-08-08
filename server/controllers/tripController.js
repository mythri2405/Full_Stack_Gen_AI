const generateTrip = (req, res) => {
    res.json({
        success: true,
        message: "Trip generated successfully",
        trip: {
            destination: "Delhi",
            days: 3,
            budget: 20000
        }
    });
};

module.exports = {
    generateTrip
};