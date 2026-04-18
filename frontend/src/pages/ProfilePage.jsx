import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLocation } from 'react-router-dom';
import axios from 'axios';

const genderOptions = ['Any', 'Male', 'Female', 'Other'];
const vehicleOptions = ['Any', 'Car', 'Bike', 'Auto'];

const ProfilePage = () => {
  const { user, token, setUser } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    college: '',
    profilePicture: '',
    travelPreferences: {
      genderPreference: 'Any',
      vehicleType: 'Any',
      defaultLocations: { home: '', work: '' }
    },
    emergencyContacts: [{ name: '', phone: '' }]
  });
  const [profilePicFile, setProfilePicFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        college: user.college || '',
        profilePicture: user.profilePicture || '',
        travelPreferences: {
          genderPreference: user.travelPreferences?.genderPreference || 'Any',
          vehicleType: user.travelPreferences?.vehicleType || 'Any',
          defaultLocations: {
            home: user.travelPreferences?.defaultLocations?.home || '',
            work: user.travelPreferences?.defaultLocations?.work || ''
          }
        },
        emergencyContacts: user.emergencyContacts || [{ name: '', phone: '' }]
      });
    }
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handlePrefChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      travelPreferences: { ...prev.travelPreferences, [name]: value }
    }));
  };

  const handleLocationChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      travelPreferences: {
        ...prev.travelPreferences,
        defaultLocations: {
          ...prev.travelPreferences.defaultLocations,
          [name]: value
        }
      }
    }));
  };

  const handleContactChange = (idx, e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const contacts = [...prev.emergencyContacts];
      contacts[idx][name] = value;
      return { ...prev, emergencyContacts: contacts };
    });
  };

  const addContact = () => {
    setForm((prev) => ({
      ...prev,
      emergencyContacts: [...prev.emergencyContacts, { name: '', phone: '' }]
    }));
  };

  const removeContact = (idx) => {
    setForm((prev) => {
      const contacts = prev.emergencyContacts.filter((_, i) => i !== idx);
      return { ...prev, emergencyContacts: contacts };
    });
  };

  const handleProfilePicChange = (e) => {
    setProfilePicFile(e.target.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    
    // Debug: Log the form data being sent
    const filteredContacts = (form.emergencyContacts || []).filter(
      c => c.name.trim() && c.phone.trim()
    );
    const requestData = {
      name: form.name,
      phone: form.phone,
      college: form.college,
      profilePicture: form.profilePicture,
      travelPreferences: form.travelPreferences,
      emergencyContacts: filteredContacts
    };
    
    console.log('=== PROFILE UPDATE DEBUG ===');
    console.log('Form data being sent:', requestData);
    console.log('User token:', token ? 'Present' : 'Missing');
    console.log('User ID:', user?._id);
    
    try {
      let profilePictureUrl = form.profilePicture;
      if (profilePicFile) {
        console.log('Uploading profile picture...');
        // Upload to backend
        const formData = new FormData();
        formData.append('profilePicture', profilePicFile);
        const uploadRes = await axios.post(
          'http://localhost:5000/api/users/upload-profile-picture',
          formData
        );
        profilePictureUrl = uploadRes.data.url;
        console.log('Profile picture uploaded successfully:', profilePictureUrl);
      }
      const requestDataWithPicture = {
        ...requestData,
        profilePicture: profilePictureUrl
      };

      console.log('Sending profile update request...');
      const res = await axios.put(
        'http://localhost:5000/api/auth/profile',
        requestDataWithPicture
      );
      console.log('Profile update successful:', res.data);
      setUser(res.data.user);
      setForm(prev => ({ ...prev, profilePicture: profilePictureUrl }));
      setSuccess('Profile updated successfully!');
    } catch (err) {
      console.log('=== PROFILE UPDATE ERROR ===');
      console.log('Error object:', err);
      console.log('Error response:', err.response);
      console.log('Error response data:', err.response?.data);
      console.log('Error response status:', err.response?.status);
      console.log('Error message:', err.message);
      
      // Show detailed backend error if available
      if (err.response?.data?.errors && Array.isArray(err.response.data.errors)) {
        const errorMessages = err.response.data.errors.map(e => `${e.param}: ${e.msg}`).join(', ');
        setError(`Validation errors: ${errorMessages}`);
        console.log('Validation errors:', err.response.data.errors);
      } else if (err.response?.data?.message) {
        setError(`Backend error: ${err.response.data.message}`);
        console.log('Backend error message:', err.response.data.message);
      } else {
        setError(`Update failed: ${err.message}`);
        console.log('Generic error message:', err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const navLinks = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/profile', label: 'Profile' },
    { to: '/rides', label: 'Ride Details' },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
      <main className="w-full max-w-2xl p-6">
        <div className="p-6 bg-white rounded-lg shadow-md mt-8 animate-fade-in">
          <h2 className="text-2xl font-bold mb-4 text-pastelnavy">User Profile</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col items-center">
              <img
                src={profilePicFile ? URL.createObjectURL(profilePicFile) : form.profilePicture || '/default-avatar.png'}
                alt="Profile"
                className="w-24 h-24 rounded-full object-cover mb-2 border"
              />
              <input type="file" accept="image/*" onChange={handleProfilePicChange} className="mb-2" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-pastelnavy">Name</label>
                <input name="name" value={form.name} onChange={handleChange} required minLength={2} maxLength={50}
                  className="w-full border rounded px-3 py-2" />
              </div>
              <div>
                <label className="block text-pastelnavy">Email</label>
                <input name="email" value={form.email} readOnly className="w-full border rounded px-3 py-2 bg-gray-100" />
              </div>
              <div>
                <label className="block text-pastelnavy">Phone</label>
                <input name="phone" value={form.phone} onChange={handleChange} required pattern="^[\+]?[1-9][\d]{0,15}$"
                  className="w-full border rounded px-3 py-2" />
              </div>
              <div>
                <label className="block text-pastelnavy">College</label>
                <input name="college" value={form.college} onChange={handleChange} required className="w-full border rounded px-3 py-2" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-pastelnavy">Gender Preference</label>
                <select name="genderPreference" value={form.travelPreferences.genderPreference} onChange={handlePrefChange}
                  className="w-full border rounded px-3 py-2">
                  {genderOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-pastelnavy">Vehicle Type</label>
                <select name="vehicleType" value={form.travelPreferences.vehicleType} onChange={handlePrefChange}
                  className="w-full border rounded px-3 py-2">
                  {vehicleOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-pastelnavy">Home Location</label>
                <input name="home" value={form.travelPreferences.defaultLocations.home} onChange={handleLocationChange}
                  className="w-full border rounded px-3 py-2" />
              </div>
              <div>
                <label className="block text-pastelnavy">Work/School Location</label>
                <input name="work" value={form.travelPreferences.defaultLocations.work} onChange={handleLocationChange}
                  className="w-full border rounded px-3 py-2" />
              </div>
            </div>
            <div>
              <label className="block text-pastelnavy mb-2">Emergency Contacts</label>
              {form.emergencyContacts.map((contact, idx) => (
                <div key={idx} className="flex gap-2 mb-2">
                  <input
                    name="name"
                    value={contact.name}
                    onChange={e => handleContactChange(idx, e)}
                    placeholder="Name"
                    className="border rounded px-2 py-1 flex-1"
                    required
                  />
                  <input
                    name="phone"
                    value={contact.phone}
                    onChange={e => handleContactChange(idx, e)}
                    placeholder="Phone"
                    className="border rounded px-2 py-1 flex-1"
                    required
                    pattern="^[\+]?[1-9][\d]{0,15}$"
                  />
                  <button type="button" onClick={() => removeContact(idx)} className="text-red-500">Remove</button>
                </div>
              ))}
              <button type="button" onClick={addContact} className="text-pastelgreen font-semibold mt-1">+ Add Contact</button>
            </div>
            {error && <div className="text-red-500">{error}</div>}
            {success && <div className="text-green-600">{success}</div>}
            <button type="submit" disabled={loading} className="bg-green-700 text-white px-6 py-2 rounded-lg shadow hover:bg-green-600 transition-colors">
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};

export default ProfilePage;