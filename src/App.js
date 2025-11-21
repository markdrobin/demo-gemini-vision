import React, { useState, useEffect } from "react";

// --- CONFIGURATION ---
// !! IMPORTANT: Get your key from Google AI Studio
// !! This should NOT be in the client in a real app!
const API_KEY = process.env.REACT_APP_API_KEY || "";
const MODEL_NAME = process.env.REACT_APP_MODEL_NAME || "gemini-2.5-flash-preview-09-2025";
const API_URL = process.env.REACT_APP_API_URL || `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${API_KEY}`;

export default function App() {
  // --- STATE ---
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [error, setError] = useState(null);

  // --- EFFECTS ---
  
  // Cleanup object URL on unmount or file change
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // --- HANDLERS ---

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      // Cleanup previous URL if exists
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setFile(selectedFile);
      // Create a preview URL
      const objectUrl = URL.createObjectURL(selectedFile);
      setPreviewUrl(objectUrl);
      // Clear previous results
      setResponse(null);
      setError(null);
    }
  };

  const handleRemoveImage = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setFile(null);
    setPreviewUrl(null);
    setResponse(null);
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !prompt) {
      setError("Please upload an image AND ask a question.");
      return;
    }
    if (!API_KEY) {
      setError("API_KEY is missing. Please add it to the code.");
      return;
    }

    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      // 1. Convert file to base64
      const imagePart = await fileToGenerativePart(file);

      // 2. Build Payload
      const payload = {
        contents: [
          {
            parts: [{ text: prompt }, imagePart],
          },
        ],
      };

      // 3. Call API
      const data = await callGeminiAPI(payload);

      // 4. Process Response
      const candidate = data.candidates?.[0];
      if (candidate && candidate.content?.parts?.[0]?.text) {
        setResponse(candidate.content.parts[0].text);
      } else {
        throw new Error("Invalid response from API.");
      }
    } catch (err) {
      console.error(err);
      setError(err.message || "An unknown error occurred.");
    } finally {
      setLoading(false);
    }
  };

  // --- RENDER HELPERS ---

  // Enhanced Markdown Parser with better styling for compact layout
  const renderMarkdown = (text) => {
    if (!text) return null;
    const html = text
      .replace(
        /## (.*)/g,
        '<h2 class="text-xl font-bold mt-4 mb-3 text-gray-800 border-b border-violet-200 pb-2">$1</h2>',
      )
      .replace(
        /# (.*)/g,
        '<h1 class="text-2xl font-bold mt-6 mb-3 bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">$1</h1>',
      )
      .replace(
        /\*\*(.*?)\*\*/g,
        '<strong class="font-bold text-gray-900">$1</strong>',
      )
      .replace(/\*(.*?)\*/g, '<em class="italic text-gray-700">$1</em>')
      .replace(/^\* (.*)/gm, '<ul class="list-disc pl-5 mb-3 space-y-1"><li class="text-gray-700 leading-relaxed">$1</li></ul>')
      .replace(/<\/ul>\n<ul class="list-disc pl-5 mb-3 space-y-1">/g, "")
      .replace(/\n\n/g, '<p class="mb-3 leading-relaxed text-gray-700">')
      .replace(/<p class="mb-3 leading-relaxed text-gray-700">$/, "")
      .replace(/\n/g, "<br />");

    return <div dangerouslySetInnerHTML={{ __html: html }} />;
  };

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 font-sans antialiased overflow-hidden flex flex-col">
      {/* Header */}
      <header className="flex-shrink-0 relative p-4 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-700 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div className="mr-3 p-2 bg-white/20 rounded-xl backdrop-blur-sm">
              <EyeIcon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Web App with 👀</h1>
              <p className="text-sm text-purple-100 font-light">Powered by Google's Gemini AI</p>
            </div>
          </div>
          <div className="hidden md:flex items-center px-4 py-2 bg-amber-500/20 rounded-lg border border-amber-300/30">
            <svg className="w-8 h-8 text-amber-200 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <p className="text-xs text-amber-100">This demo includes the API key in the client-side code for simplicity.<br/>
                    <strong className="font-semibold">NEVER do this in production.</strong> The API call should be in a secure backend.</p>
          </div>
        </div>
      </header>

      {/* Main Content - Split Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Input Form */}
        <div className="w-1/2 border-r border-gray-200 bg-white/80 backdrop-blur-sm flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6">
            <form
              onSubmit={handleSubmit}
              className="space-y-6 h-full flex flex-col"
            >
              {/* File Input / Image Preview */}
              <div className="flex-grow flex flex-col min-h-0">
                <label className="block text-sm font-semibold text-gray-800 mb-3 flex items-center flex-shrink-0">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white text-xs font-bold mr-2">1</span>
                  Upload an Image
                </label>
                <div className="flex items-center justify-center w-full flex-grow min-h-0">
                  {previewUrl ? (
                    <div className="relative group w-full h-full animate-fadeIn flex items-center justify-center max-h-[calc(100vh-400px)]">
                      <div className="absolute -inset-1 bg-gradient-to-r from-violet-600 to-indigo-600 rounded-xl blur opacity-25 group-hover:opacity-40 transition duration-300"></div>
                      <div className="relative bg-white p-3 rounded-xl shadow-xl border border-gray-200 w-full h-full flex items-center justify-center">
                        <label className="block cursor-pointer w-full h-full flex items-center justify-center">
                          <img
                            src={previewUrl}
                            alt="Preview"
                            className="max-w-full max-h-full rounded-lg shadow-md object-contain"
                          />
                          <input
                            type="file"
                            className="hidden"
                            accept="image/*"
                            onChange={handleFileChange}
                          />
                          <div className="absolute inset-0 bg-black/0 hover:bg-black/5 rounded-lg transition-colors flex items-center justify-center">
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 px-3 py-1.5 rounded-lg shadow-lg text-sm font-medium text-gray-700">
                              Click to change image
                            </div>
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors shadow-lg hover:scale-110 transform duration-200 z-10"
                          aria-label="Remove image"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className={`group flex flex-col items-center justify-center w-full h-full border-2 border-dashed rounded-xl cursor-pointer transition-all duration-300 border-gray-300 bg-gradient-to-br from-gray-50 to-gray-100 hover:border-violet-400 hover:bg-gradient-to-br hover:from-violet-50 hover:to-indigo-50 hover:shadow-lg`}>
                      <div className="flex flex-col items-center justify-center pt-4 pb-4">
                        <div className="mb-2 transition-transform duration-300 group-hover:scale-110 text-gray-400">
                          <UploadIcon className="w-8 h-8" />
                        </div>
                        <p className="mb-1 text-sm font-medium transition-colors text-gray-600">
                          <span className="font-semibold">Click to upload</span>
                        </p>
                        <p className="text-xs text-gray-500">
                          PNG, JPG, GIF or WEBP
                        </p>
                      </div>
                      <input
                        type="file"
                        className="hidden"
                        accept="image/*"
                        onChange={handleFileChange}
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Prompt Input */}
              <div className="flex-shrink-0 mt-8">
                <label
                  htmlFor="prompt"
                  className="block text-sm font-semibold text-gray-800 mb-3 flex items-center"
                >
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white text-xs font-bold mr-2">2</span>
                  Ask a Question
                </label>
                <div className="relative">
                  <input
                    type="text"
                    id="prompt"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g., What is this? Describe the scene. Transcribe any text you see."
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-violet-200 focus:border-violet-500 shadow-sm transition-all duration-200 text-gray-800 placeholder-gray-400 bg-white"
                    required
                  />
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Button */}
              <div className="flex-shrink-0 mt-auto pt-4">
                <button
                  type="submit"
                  disabled={loading || !file || !prompt}
                  className={`w-full flex items-center justify-center px-6 py-3 border border-transparent text-base font-semibold rounded-xl text-white shadow-lg transition-all duration-300 transform ${
                    loading || !file || !prompt
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:from-violet-700 hover:via-purple-700 hover:to-indigo-700 hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] focus:ring-4 focus:ring-violet-300"
                  }`}
                >
                  {loading ? (
                    <>
                      <LoaderIcon className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" />
                      <span className="animate-pulse">Analyzing...</span>
                    </>
                  ) : (
                    <>
                      <SparklesIcon className="mr-2 w-5 h-5" />
                      Ask Gemini
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Panel - Results */}
        <div className="w-1/2 bg-gradient-to-br from-gray-50 to-blue-50/50 flex flex-col overflow-hidden">
          <div className="flex-shrink-0 p-4 border-b border-gray-200 bg-white/50">
            <h2 className="text-lg font-bold bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent flex items-center">
              <SparklesIcon className="w-5 h-5 text-violet-600 mr-2" />
              Results
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            {error && (
              <div className="animate-fadeIn mb-6 p-4 bg-gradient-to-r from-red-50 to-rose-50 text-red-800 rounded-xl border-l-4 border-red-500 shadow-lg">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-red-600 mr-3 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <div>
                    <strong className="font-bold block mb-1">Error</strong>
                    <p className="text-sm">{error}</p>
                  </div>
                </div>
              </div>
            )}

            {response && (
              <div className="animate-fadeIn bg-white p-6 rounded-xl shadow-xl border border-gray-100">
                <div className="prose prose-sm md:prose-base prose-indigo max-w-none prose-headings:text-gray-800 prose-p:text-gray-700 prose-strong:text-gray-900 prose-a:text-indigo-600 prose-headings:mt-4 prose-headings:mb-2">
                  {renderMarkdown(response)}
                </div>
              </div>
            )}

            {loading && (
              <div className="flex flex-col items-center justify-center py-16 animate-fadeIn">
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-violet-200 border-t-violet-600 rounded-full animate-spin"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <SparklesIcon className="w-6 h-6 text-violet-600 animate-pulse" />
                  </div>
                </div>
                <p className="mt-4 text-gray-600 font-medium">Processing your request...</p>
              </div>
            )}

            {!response && !loading && !error && (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="p-4 bg-gradient-to-br from-violet-100 to-indigo-100 rounded-2xl mb-4">
                  <EyeIcon className="w-12 h-12 text-violet-600 opacity-50" />
                </div>
                <p className="text-gray-500 text-lg font-medium">Results will appear here</p>
                <p className="text-gray-400 text-sm mt-2">Upload an image and ask a question to get started</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add custom styles for animations */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.5s ease-out;
        }
      `}</style>
    </div>
  );
}

// --- API LOGIC (The "Backend" Service) ---

async function callGeminiAPI(payload) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.json();
    throw new Error(
      `API Error: ${errorBody.error?.message || response.statusText}`,
    );
  }

  return await response.json();
}

function fileToGenerativePart(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64Data = reader.result.split(",")[1];
      resolve({
        inlineData: {
          mimeType: file.type,
          data: base64Data,
        },
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// --- ICONS (Simple SVGs) ---

const EyeIcon = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const UploadIcon = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const SparklesIcon = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
  </svg>
);

const LoaderIcon = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
  </svg>
);
