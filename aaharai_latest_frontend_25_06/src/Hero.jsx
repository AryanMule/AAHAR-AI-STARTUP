import React from "react";
import "./Hero.css";
export default function Hero() {
  return (
    <div className="min-h-screen bg-[#F7F5EE] font-sans text-[#2C3E2B] selection:bg-[#CBD5E1] p-4 md:p-8 flex flex-col justify-between">
      {/* Navbar */}
      <header className="max-w-7xl w-full mx-auto flex justify-between items-center py-4">
        {/* Logo */}
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-[#41724E] rounded-md flex items-center justify-center text-white text-xs font-bold">
            🛡️
          </div>
          <span className="font-bold text-lg tracking-wide text-[#1E2E20]">
            AAHAR<span className="text-[#41724E] font-medium">.AI</span>
          </span>
        </div>

        {/* Explore Button */}
        <button className="flex items-center gap-2 border border-[#CBD5E1] bg-white hover:bg-gray-50 transition-colors px-4 py-2 rounded-full text-sm font-medium shadow-sm">
          Explore
          <span className="text-xs">→</span>
        </button>
      </header>

      {/* Main Content Hero */}
      <main className="max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto py-12">
        {/* Left Side: Phone Mockup Container */}
        <div className="lg:col-span-5 flex justify-center items-center relative">
          {/* Decorative Organic/Blob Background Shape */}
          <div className="absolute w-[280px] h-[340px] sm:w-[350px] sm:h-[420px] bg-[#EAE6DB] rounded-[40%_60%_70%_30%_/_40%_50%_60%_50%] overflow-hidden -z-10 translate-x-[-10px]">
            {/* Soft kitchen placeholder background inside the shape */}
            <div className="w-full h-full opacity-40 bg-gradient-to-tr from-orange-100 to-green-100 mix-blend-multiply" />
          </div>

          {/* iPhone Mockup wrapper */}
          <div className="relative w-[260px] h-[530px] bg-black rounded-[45px] p-3 shadow-2xl border-4 border-[#1A1A1A]">
            {/* Dynamic Island */}
            <div className="absolute top-4 left-1/2 transform -translate-x-1/2 w-24 h-6 bg-black rounded-full z-20" />

            {/* Phone Screen Screen */}
            <div className="w-full h-full bg-white rounded-[38px] overflow-hidden flex flex-col justify-between p-4 relative pt-12">
              {/* Top scanning area */}
              <div className="border-2 border-dashed border-green-500/50 rounded-xl p-4 bg-gray-50 flex flex-col items-center justify-center flex-1 mb-4">
                <div className="w-full h-24 border border-gray-300 bg-white rounded flex flex-col items-center justify-center p-2">
                  <div className="w-3/4 h-2 bg-gray-200 rounded mb-2"></div>
                  <div className="w-1/2 h-2 bg-gray-200 rounded mb-4"></div>
                  <div className="w-full h-6 bg-gray-800 rounded-sm flex items-center justify-center text-[10px] text-white tracking-widest">
                    |||| | || ||| ||
                  </div>
                </div>
              </div>

              {/* Bottom Ingredients list sheet */}
              <div className="bg-white rounded-2xl shadow-[0_-4px_20px_rgba(0,0,0,0.05)] p-3">
                <h4 className="text-xs font-bold text-gray-700 mb-2 flex justify-between items-center">
                  <span>Ingredients</span>
                  <span className="text-[10px] text-gray-400">5 detected</span>
                </h4>
                <div className="space-y-1.5">
                  {[
                    { name: "Nuts", status: "🔴 Danger" },
                    { name: "Gluten", status: "🟡 Warning" },
                    { name: "Soybean", status: "🟡 Warning" },
                    { name: "Dairy", status: "🟢 Safe" },
                    { name: "Eggs", status: "🟢 Safe" },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between items-center p-2 bg-gray-50 rounded-lg text-[11px]"
                    >
                      <span className="font-medium text-gray-700">
                        {item.name}
                      </span>
                      <span className="text-[10px]">{item.status}</span>
                    </div>
                  ))}
                </div>
                <button className="w-full mt-3 bg-[#41724E] hover:bg-[#345c3e] text-white text-xs py-2 rounded-xl font-medium transition-colors">
                  Scan Again
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Copy & Widgets */}
        <div className="lg:col-span-7 flex flex-col justify-center space-y-6 lg:pl-6">
          <div>
            <span className="text-sm tracking-wide font-medium text-gray-500">
              refined serif, <span className="text-[#41724E]">new version</span>
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-normal text-[#1E2E20] mt-2 leading-tight">
              Know what's in <br />
              your food,{" "}
              <span className="px-4 py-1 rounded-full bg-gradient-to-r from-green-100 via-blue-100 to-indigo-100 border border-blue-200 shadow-sm inline-block font-medium italic text-transparent bg-clip-text bg-gradient-to-r from-emerald-700 to-sky-700">
                elegantly.
              </span>
            </h1>
            <p className="text-xs sm:text-sm font-semibold tracking-widest text-gray-400 mt-4 uppercase">
              AI-Powered Allergen Detection • Redesigned
            </p>
          </div>

          <p className="text-gray-600 max-w-md text-sm sm:text-base leading-relaxed font-serif">
            Discover the new AAHAR-AI. An expansive, sophisticated digital
            experience. Experience custom controls, ultra refined typography,
            and seamless math-based risk scores, designed with a pure holistic
            focus.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button className="bg-[#41724E] hover:bg-[#345c3e] text-white px-6 py-3 rounded-full text-sm font-medium shadow-md transition-all flex items-center gap-2">
              Explore Features <span>→</span>
            </button>
            <button className="text-gray-600 hover:text-black px-4 py-3 text-sm font-medium transition-colors">
              Read design story
            </button>
          </div>

          {/* Floating Widget: Precision Risk Scoring */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xl shadow-gray-200/50 max-w-md mt-6">
            <h3 className="text-sm font-bold text-[#1E2E20]">
              Precision Risk Scoring
            </h3>
            <p className="text-xs text-gray-400 mb-4">
              Risk scoring calculated via user dynamic dashboard
            </p>

            {/* Formula display */}
            {/* Replace the old Formula display block with this for pixel-perfect layout alignment */}
            <div className="bg-gray-50 border border-gray-100 rounded-xl p-4 flex items-center justify-center mb-4 font-mono text-xs text-gray-600">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium text-gray-400">Formula =</span>
                <div className="inline-flex flex-col items-center text-center px-1">
                  <span className="border-b border-gray-600 pb-0.5 px-2">
                    SDE
                  </span>
                  <span className="pt-0.5 px-2">Gen risks</span>
                </div>
                <span className="text-gray-700 font-sans">× (10% + α)</span>
              </div>
            </div>

            {/* Severity Badges row */}
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-red-50 border border-red-100 p-2 rounded-xl text-center">
                <span className="block text-[10px] font-bold text-red-500 uppercase">
                  High
                </span>
                <span className="text-[10px] text-red-700 font-medium">
                  Critical risk allergens
                </span>
              </div>
              <div className="bg-amber-50 border border-amber-100 p-2 rounded-xl text-center">
                <span className="block text-[10px] font-bold text-amber-600 uppercase">
                  Medium
                </span>
                <span className="text-[10px] text-amber-700 font-medium">
                  Trace elements
                </span>
              </div>
              <div className="bg-green-50 border border-green-100 p-2 rounded-xl text-center">
                <span className="block text-[10px] font-bold text-green-600 uppercase">
                  Low
                </span>
                <span className="text-[10px] text-green-700 font-medium">
                  Safe alternatives
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
