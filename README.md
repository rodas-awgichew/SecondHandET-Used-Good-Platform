# SecondHandET - Used Goods Platform

A modern e-commerce platform for buying and selling used goods in Ethiopia, built with Python, TypeScript, and web technologies.

## 📋 Overview

SecondHandET is a comprehensive used goods marketplace platform that connects buyers and sellers. It provides a user-friendly interface for browsing, listing, and trading second-hand items with secure transactions and reliable service.

## 🚀 Features

- **Browse & Search**: Explore a wide variety of used items with advanced filtering
- **Product Listings**: Easy-to-use interface for sellers to list their items
- **User Authentication**: Secure login and account management
- **Transaction Management**: Safe buying and selling transactions
- **Responsive Design**: Works seamlessly on desktop and mobile devices
- **Modern UI/UX**: Intuitive interface for all users

## 🛠️ Tech Stack

- **Backend**: Python (73.5%)
- **Frontend**: TypeScript (17.2%), JavaScript (2.5%)
- **Templating**: Mako (3.1%)
- **Styling**: CSS (2.2%)
- **Containerization**: Docker (1.5%)

## 📦 Prerequisites

Before you begin, ensure you have the following installed:

- Python 3.8 or higher
- Node.js and npm (for TypeScript/JavaScript components)
- Docker (optional, for containerized deployment)
- Git

## 🔧 Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/rodas-awgichew/SecondHandET-Used-Good-Platform.git
   cd SecondHandET-Used-Good-Platform
   ```

2. **Set up Python environment**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install Python dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Install Node dependencies** (if applicable)
   ```bash
   npm install
   ```

5. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

6. **Run database migrations** (if applicable)
   ```bash
   python manage.py migrate
   ```

## 🚀 Running the Application

### Development Mode

```bash
# Start the development server
python manage.py runserver
```

The application will be available at `http://localhost:8000`

### Production Mode with Docker

```bash
docker build -t secondhandet .
docker run -p 8000:8000 secondhandet
```

## 📁 Project Structure

```
SecondHandET-Used-Good-Platform/
├── backend/              # Python backend code
├── frontend/             # TypeScript/JavaScript frontend
├── templates/            # Mako templates
├── static/              # CSS and static assets
├── requirements.txt     # Python dependencies
├── package.json         # Node.js dependencies
├── Dockerfile          # Docker configuration
└── README.md           # This file
```

## 💡 Usage

### For Buyers
1. Browse available items
2. Filter by category, price, location
3. View detailed product information
4. Contact sellers or make purchases

### For Sellers
1. Create an account and verify your profile
2. List items with photos and descriptions
3. Manage your listings
4. Communicate with potential buyers

## 🤝 Contributing

Contributions are welcome! Here's how you can help:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

Please ensure your code follows the project's coding standards and includes appropriate documentation.

## 🐛 Issues & Bug Reports

Found a bug? Please create an issue on the [Issues page](https://github.com/rodas-awgichew/SecondHandET-Used-Good-Platform/issues) with:
- Clear description of the issue
- Steps to reproduce
- Expected vs actual behavior
- Screenshots (if applicable)

## 📝 License

This project is currently unlicensed. See the LICENSE file for more information.

## 👤 Author

**Rodas Awgichew**
- GitHub: [@rodas-awgichew](https://github.com/rodas-awgichew)

## 📧 Contact & Support

For questions, suggestions, or support:
- Open an issue on GitHub
- Contact the project maintainer

## 🙏 Acknowledgments

- Thanks to all contributors
- Built with modern web technologies
- Designed for the Ethiopian community

---

**Happy Trading! 🎉**

*Last Updated: August 2026*
