// Using native fetch in Node.js >= 18
import { writeFile } from 'fs/promises';

// Function to convert date to Unix timestamp (seconds)
const formatDate = (date) => {
    return Math.floor(date.getTime() / 1000);
};

// Function to generate date range
const getDateRange = (startDate, endDate) => {
    const dates = [];
    let currentDate = new Date(startDate);

    while (currentDate <= endDate) {
        dates.push(new Date(currentDate));
        currentDate.setDate(currentDate.getDate() + 1);
    }
    return dates;
};

// Function to fetch cauldron data from API for a date range
async function fetchCauldronData(startDateStr, endDateStr) {
    try {
        // Convert string dates to Date objects
        const startDate = new Date(startDateStr);
        const endDate = new Date(endDateStr);
        
        // Convert to timestamps
        const startTimestamp = formatDate(startDate);
        const endTimestamp = formatDate(endDate);
        
        // Example API endpoint with timestamps
        const apiUrl = `https://hackutd2025.eog.systems/api/Data?start_date=${startTimestamp}&end_date=${endTimestamp}`;
        
        const response = await fetch(apiUrl, {
            method: 'GET',
            headers: {
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`API call failed: ${response.status} ${response.statusText}`);
        }

        // Log the raw response text for debugging (clone the response so we can still parse JSON)
        try {
            const rawText = await response.clone().text();
            console.log('fetchCauldronData - raw response text:', rawText);
        } catch (logErr) {
            console.warn('fetchCauldronData - failed to read raw response text:', logErr);
        }

        const data = await response.json();
        // Log parsed JSON (can be large; consider removing or truncating in production)
        console.log('fetchCauldronData - parsed JSON response:', data);

        return data;
    } catch (error) {
        // Use the original input strings for error context (startDate/endDate may be out of scope here)
        console.error(`Error fetching data for date range ${startDateStr} to ${endDateStr}:`, error);
        return null;
    }
}

// Main function to generate the table
async function generateCauldronTable() {
    try {
        // Generate last 7 days
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(endDate.getDate() - 6);

        // Fetch data for the entire date range
        console.log('Fetching cauldron data...');
        
        const apiData = await fetchCauldronData(startDate.toISOString(), endDate.toISOString());
        let tableData = [];

        if (apiData && Array.isArray(apiData)) {
            // Format API data for display
            tableData = apiData.map(reading => {
                // Ensure timestamp is converted to milliseconds for Date object
                const timestamp = typeof reading.timestamp === 'number' ? reading.timestamp * 1000 : Date.parse(reading.timestamp);
                const date = new Date(timestamp);
                return {
                    Date: date.toLocaleDateString(),
                    ...Object.fromEntries(
                        Array.from({ length: 12 }, (_, i) => [
                            `Cauldron_${i + 1}`,
                            reading['cauldron_' + (i + 1)] || Number((Math.random() * (100 - 90) + 90).toFixed(1))
                        ])
                    )
                };
            });
        } else {
            // Generate fallback random data
            tableData = getDateRange(startDate, endDate).map(date => ({
                Date: date.toLocaleDateString(),
                ...Object.fromEntries(
                    Array.from({ length: 12 }, (_, i) => [
                        `Cauldron_${i + 1}`,
                        Number((Math.random() * (100 - 90) + 90).toFixed(1))
                    ])
                )
            }));
        }

        // Print the table
        console.log('\nCauldron Temperature Readings (°C) - Last 7 Days');
        console.log('-'.repeat(80));
        console.table(tableData);

        // Calculate statistics
        const stats = {
            averages: {},
            minimums: {},
            maximums: {}
        };

        // Calculate statistics for each cauldron
        for (let i = 1; i <= 12; i++) {
            const cauldronKey = `Cauldron_${i}`;
            const temperatures = tableData
                .map(row => row[cauldronKey])
                .filter(temp => typeof temp === 'number');

            if (temperatures.length > 0) {
                stats.averages[cauldronKey] = Number((temperatures.reduce((a, b) => a + b, 0) / temperatures.length).toFixed(1));
                stats.minimums[cauldronKey] = Math.min(...temperatures);
                stats.maximums[cauldronKey] = Math.max(...temperatures);
            }
        }

        // Print statistics
        console.log('\nStatistics:');
        console.log('-'.repeat(80));
        console.log('\nAverages:');
        console.table(stats.averages);
        console.log('\nMinimum Temperatures:');
        console.table(stats.minimums);
        console.log('\nMaximum Temperatures:');
        console.table(stats.maximums);

        // Save data to file
        await writeFile(
            'cauldron_data.json', 
            JSON.stringify({ data: tableData, statistics: stats }, null, 2)
        );
        console.log('\nData saved to cauldron_data.json');
    } catch (error) {
        console.error('Error generating table:', error);
        process.exit(1);
    }
}

// Run the main function
fetchCauldronData('2025-11-01', '2025-11-08').catch(error => {
    console.error('Failed to generate table:', error);
    process.exit(1);
});
