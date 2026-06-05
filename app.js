const { createApp } = Vue;

const API_KEY = 'OG55XHaSSlxcOM4q3CAl5vrprDSfDpTqlbfwzeNj';
const API_BASE_URL = 'https://api.nasa.gov/planetary/apod';

createApp({
    data() {
        return {
            apodData: null,
            loading: true,
            error: null,
            currentDate: new Date().toISOString().split('T')[0] // Today's date in YYYY-MM-DD format
        };
    },
    computed: {
        isToday() {
            const today = new Date().toISOString().split('T')[0];
            return this.currentDate === today;
        }
    },
    methods: {
        async fetchAPOD(date) {
            this.loading = true;
            this.error = null;

            try {
                const url = `${API_BASE_URL}?api_key=${API_KEY}&date=${date}`;
                const response = await fetch(url);

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                const data = await response.json();
                this.apodData = data;
                this.currentDate = date;
            } catch (error) {
                console.error('Error fetching APOD:', error);
                this.error = 'Failed to load Astronomy Picture of the Day. Please try again.';
            } finally {
                this.loading = false;
            }
        },

        previousDay() {
            if (this.loading) return;

            const currentDate = new Date(this.currentDate);
            currentDate.setDate(currentDate.getDate() - 1);

            // NASA APOD API starts from June 16, 1995
            const minDate = new Date('1995-06-16');
            if (currentDate >= minDate) {
                const newDate = currentDate.toISOString().split('T')[0];
                this.fetchAPOD(newDate);
            }
        },

        nextDay() {
            if (this.loading || this.isToday) return;

            const currentDate = new Date(this.currentDate);
            currentDate.setDate(currentDate.getDate() + 1);

            const today = new Date();
            if (currentDate <= today) {
                const newDate = currentDate.toISOString().split('T')[0];
                this.fetchAPOD(newDate);
            }
        },

        formatDate(dateString) {
            const date = new Date(dateString);
            const options = {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            };
            return date.toLocaleDateString('en-US', options);
        }
    },

    mounted() {
        // Load today's APOD when the app starts
        this.fetchAPOD(this.currentDate);
    }
}).mount('#app');
