#!/usr/bin/env node

import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = 'http://localhost:5000';
const API_URL = `${BASE_URL}/api`;

console.log('🧪 LegalClarify API Test Suite');
console.log('================================');

// Test configuration
const config = {
  timeout: 30000, // 30 seconds
  retries: 3,
  delay: 1000 // 1 second between retries
};

// Global test state
let testResults = {
  passed: 0,
  failed: 0,
  total: 0,
  errors: []
};

// Helper functions
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function logTest(name, status, details = '') {
  testResults.total++;
  const icon = status === 'PASS' ? '✅' : '❌';
  const color = status === 'PASS' ? '\x1b[32m' : '\x1b[31m';
  console.log(`${icon} ${color}${name}\x1b[0m ${details}`);
  
  if (status === 'PASS') {
    testResults.passed++;
  } else {
    testResults.failed++;
    testResults.errors.push({ name, details });
  }
}

async function makeRequest(method, url, data = null, timeout = config.timeout) {
  const options = {
    method,
    url: `${API_URL}${url}`,
    timeout,
    validateStatus: () => true // Don't throw on 4xx/5xx
  };

  if (data) {
    if (data instanceof FormData) {
      options.data = data;
      options.headers = { 'Content-Type': 'multipart/form-data' };
    } else {
      options.data = data;
      options.headers = { 'Content-Type': 'application/json' };
    }
  }

  try {
    const response = await axios(options);
    return response;
  } catch (error) {
    throw new Error(`Request failed: ${error.message}`);
  }
}

// Test functions
async function testHealthEndpoints() {
  console.log('\n📋 Testing Health Endpoints');
  console.log('----------------------------');

  try {
    // Test /health endpoint
    const healthResponse = await axios.get(`${BASE_URL}/health`, { timeout: 5000 });
    if (healthResponse.status === 200 && healthResponse.data.status) {
      logTest('Health Check', 'PASS', `Status: ${healthResponse.data.status}`);
    } else {
      logTest('Health Check', 'FAIL', `Status: ${healthResponse.status}`);
    }
  } catch (error) {
    logTest('Health Check', 'FAIL', error.message);
  }

  try {
    // Test /metrics endpoint
    const metricsResponse = await axios.get(`${BASE_URL}/metrics`, { timeout: 5000 });
    if (metricsResponse.status === 200 && metricsResponse.data.uptime) {
      logTest('Metrics Endpoint', 'PASS', `Uptime: ${metricsResponse.data.uptime.human}`);
    } else {
      logTest('Metrics Endpoint', 'FAIL', `Status: ${metricsResponse.status}`);
    }
  } catch (error) {
    logTest('Metrics Endpoint', 'FAIL', error.message);
  }

  try {
    // Test /status endpoint
    const statusResponse = await axios.get(`${BASE_URL}/status`, { timeout: 5000 });
    if (statusResponse.status === 200 && statusResponse.data.service) {
      logTest('Status Endpoint', 'PASS', `Service: ${statusResponse.data.service}`);
    } else {
      logTest('Status Endpoint', 'FAIL', `Status: ${statusResponse.status}`);
    }
  } catch (error) {
    logTest('Status Endpoint', 'FAIL', error.message);
  }
}

async function testDocumentEndpoints() {
  console.log('\n📄 Testing Document Endpoints');
  console.log('------------------------------');

  let documentId = null;

  try {
    // Test document list (should work even with no documents)
    const listResponse = await makeRequest('GET', '/documents');
    if (listResponse.status === 200 && listResponse.data.success !== undefined) {
      logTest('Get Documents List', 'PASS', `Found ${listResponse.data.data?.length || 0} documents`);
    } else {
      logTest('Get Documents List', 'FAIL', `Status: ${listResponse.status}`);
    }
  } catch (error) {
    logTest('Get Documents List', 'FAIL', error.message);
  }

  try {
    // Test document upload with sample text file
    const sampleText = 'This is a sample legal document for testing purposes.\n\nWHEREAS, this document serves as a test contract;\nNOW THEREFORE, the parties agree to the following terms...';
    
    const formData = new FormData();
    const textBlob = new Blob([sampleText], { type: 'text/plain' });
    formData.append('document', textBlob, 'sample-contract.txt');

    const uploadResponse = await makeRequest('POST', '/documents/upload', formData);
    
    if (uploadResponse.status === 201 && uploadResponse.data.success) {
      documentId = uploadResponse.data.data.id;
      logTest('Document Upload', 'PASS', `Document ID: ${documentId}`);
    } else {
      logTest('Document Upload', 'FAIL', `Status: ${uploadResponse.status}, Response: ${JSON.stringify(uploadResponse.data)}`);
    }
  } catch (error) {
    logTest('Document Upload', 'FAIL', error.message);
  }

  if (documentId) {
    try {
      // Test document processing
      const processResponse = await makeRequest('POST', `/documents/${documentId}/process`);
      if (processResponse.status === 200 && processResponse.data.success) {
        logTest('Document Processing', 'PASS', 'Processing started');
        
        // Wait a bit for processing
        await sleep(2000);
        
        // Check document status
        const statusResponse = await makeRequest('GET', `/documents/${documentId}`);
        if (statusResponse.status === 200 && statusResponse.data.success) {
          logTest('Get Document Details', 'PASS', `Status: ${statusResponse.data.data.status}`);
        } else {
          logTest('Get Document Details', 'FAIL', `Status: ${statusResponse.status}`);
        }
      } else {
        logTest('Document Processing', 'FAIL', `Status: ${processResponse.status}`);
      }
    } catch (error) {
      logTest('Document Processing', 'FAIL', error.message);
    }
  }

  return documentId;
}

async function testAnalysisEndpoints(documentId) {
  if (!documentId) {
    console.log('\n⚠️  Skipping Analysis Tests (No document ID)');
    return;
  }

  console.log('\n🔍 Testing Analysis Endpoints');
  console.log('-----------------------------');

  try {
    // Test analysis start
    const analysisResponse = await makeRequest('POST', `/analysis/analyze/${documentId}`, {
      stages: ['understanding', 'complexity']
    });
    
    if (analysisResponse.status === 200 && analysisResponse.data.success) {
      logTest('Start Analysis', 'PASS', 'Analysis started');
      
      // Wait for analysis to complete
      await sleep(5000);
      
      // Get analysis results
      const resultsResponse = await makeRequest('GET', `/analysis/${documentId}`);
      if (resultsResponse.status === 200 && resultsResponse.data.success) {
        logTest('Get Analysis Results', 'PASS', `Found ${resultsResponse.data.data.totalAnalyses || 0} analyses`);
      } else {
        logTest('Get Analysis Results', 'FAIL', `Status: ${resultsResponse.status}`);
      }
    } else {
      logTest('Start Analysis', 'FAIL', `Status: ${analysisResponse.status}`);
    }
  } catch (error) {
    logTest('Start Analysis', 'FAIL', error.message);
  }

  try {
    // Test explanation generation
    const explanationResponse = await makeRequest('POST', `/analysis/explain/${documentId}`, {
      terms: ['whereas', 'therefore'],
      mode: 'manual'
    });
    
    if (explanationResponse.status === 200 && explanationResponse.data.success) {
      logTest('Generate Explanations', 'PASS', `Generated ${explanationResponse.data.data.explanations?.length || 0} explanations`);
      
      // Get explanations
      const getExplanationsResponse = await makeRequest('GET', `/analysis/explanations/${documentId}`);
      if (getExplanationsResponse.status === 200 && getExplanationsResponse.data.success) {
        logTest('Get Explanations', 'PASS', `Found ${getExplanationsResponse.data.data.explanations?.length || 0} explanations`);
      } else {
        logTest('Get Explanations', 'FAIL', `Status: ${getExplanationsResponse.status}`);
      }
    } else {
      logTest('Generate Explanations', 'FAIL', `Status: ${explanationResponse.status}`);
    }
  } catch (error) {
    logTest('Generate Explanations', 'FAIL', error.message);
  }
}

async function testChatEndpoints(documentId) {
  console.log('\n💬 Testing Chat Endpoints');
  console.log('-------------------------');

  let sessionId = null;

  try {
    // Create chat session
    const createResponse = await makeRequest('POST', '/chat/sessions', {
      documentId,
      title: 'Test Chat Session'
    });
    
    if (createResponse.status === 201 && createResponse.data.success) {
      sessionId = createResponse.data.data.id;
      logTest('Create Chat Session', 'PASS', `Session ID: ${sessionId}`);
    } else {
      logTest('Create Chat Session', 'FAIL', `Status: ${createResponse.status}`);
    }
  } catch (error) {
    logTest('Create Chat Session', 'FAIL', error.message);
  }

  if (sessionId) {
    try {
      // Send message
      const messageResponse = await makeRequest('POST', `/chat/sessions/${sessionId}/messages`, {
        message: 'What is this document about?'
      });
      
      if (messageResponse.status === 200 && messageResponse.data.success) {
        logTest('Send Chat Message', 'PASS', 'Message sent successfully');
        
        // Get session details
        const sessionResponse = await makeRequest('GET', `/chat/sessions/${sessionId}`);
        if (sessionResponse.status === 200 && sessionResponse.data.success) {
          const messages = sessionResponse.data.data.messages || [];
          logTest('Get Chat Session', 'PASS', `Found ${messages.length} messages`);
        } else {
          logTest('Get Chat Session', 'FAIL', `Status: ${sessionResponse.status}`);
        }
      } else {
        logTest('Send Chat Message', 'FAIL', `Status: ${messageResponse.status}`);
      }
    } catch (error) {
      logTest('Send Chat Message', 'FAIL', error.message);
    }

    try {
      // Get all sessions
      const sessionsResponse = await makeRequest('GET', '/chat/sessions');
      if (sessionsResponse.status === 200 && sessionsResponse.data.success) {
        logTest('Get Chat Sessions', 'PASS', `Found ${sessionsResponse.data.data?.length || 0} sessions`);
      } else {
        logTest('Get Chat Sessions', 'FAIL', `Status: ${sessionsResponse.status}`);
      }
    } catch (error) {
      logTest('Get Chat Sessions', 'FAIL', error.message);
    }
  }
}

async function testUserEndpoints() {
  console.log('\n👤 Testing User Endpoints');
  console.log('-------------------------');

  let userId = null;

  try {
    // Create user
    const createResponse = await makeRequest('POST', '/users', {
      email: `test.${Date.now()}@example.com`,
      username: `testuser${Date.now()}`,
      name: 'Test User',
      expertiseLevel: 'INTERMEDIATE'
    });
    
    if (createResponse.status === 201 && createResponse.data.success) {
      userId = createResponse.data.data.id;
      logTest('Create User', 'PASS', `User ID: ${userId}`);
    } else {
      logTest('Create User', 'FAIL', `Status: ${createResponse.status}`);
    }
  } catch (error) {
    logTest('Create User', 'FAIL', error.message);
  }

  if (userId) {
    try {
      // Get user
      const getUserResponse = await makeRequest('GET', `/users/${userId}`);
      if (getUserResponse.status === 200 && getUserResponse.data.success) {
        logTest('Get User', 'PASS', `Name: ${getUserResponse.data.data.name}`);
      } else {
        logTest('Get User', 'FAIL', `Status: ${getUserResponse.status}`);
      }
    } catch (error) {
      logTest('Get User', 'FAIL', error.message);
    }

    try {
      // Update user
      const updateResponse = await makeRequest('PUT', `/users/${userId}`, {
        name: 'Updated Test User',
        expertiseLevel: 'ADVANCED'
      });
      
      if (updateResponse.status === 200 && updateResponse.data.success) {
        logTest('Update User', 'PASS', 'User updated successfully');
      } else {
        logTest('Update User', 'FAIL', `Status: ${updateResponse.status}`);
      }
    } catch (error) {
      logTest('Update User', 'FAIL', error.message);
    }
  }
}

async function testErrorHandling() {
  console.log('\n⚠️  Testing Error Handling');
  console.log('--------------------------');

  try {
    // Test 404 endpoint
    const notFoundResponse = await makeRequest('GET', '/nonexistent');
    if (notFoundResponse.status === 404) {
      logTest('404 Handling', 'PASS', 'Correctly returns 404');
    } else {
      logTest('404 Handling', 'FAIL', `Expected 404, got ${notFoundResponse.status}`);
    }
  } catch (error) {
    logTest('404 Handling', 'FAIL', error.message);
  }

  try {
    // Test invalid document ID
    const invalidDocResponse = await makeRequest('GET', '/documents/invalid-id');
    if (invalidDocResponse.status >= 400) {
      logTest('Invalid Document ID', 'PASS', 'Correctly handles invalid ID');
    } else {
      logTest('Invalid Document ID', 'FAIL', `Expected error, got ${invalidDocResponse.status}`);
    }
  } catch (error) {
    logTest('Invalid Document ID', 'FAIL', error.message);
  }

  try {
    // Test invalid JSON
    const invalidJsonResponse = await axios.post(`${API_URL}/users`, 'invalid json', {
      headers: { 'Content-Type': 'application/json' },
      validateStatus: () => true,
      timeout: 5000
    });
    
    if (invalidJsonResponse.status >= 400) {
      logTest('Invalid JSON Handling', 'PASS', 'Correctly handles invalid JSON');
    } else {
      logTest('Invalid JSON Handling', 'FAIL', `Expected error, got ${invalidJsonResponse.status}`);
    }
  } catch (error) {
    logTest('Invalid JSON Handling', 'FAIL', error.message);
  }
}

// Main test runner
async function runTests() {
  console.log(`🕐 Starting tests at ${new Date().toISOString()}`);
  console.log(`🎯 Target: ${BASE_URL}`);
  
  try {
    // Check if server is running
    await axios.get(`${BASE_URL}/status`, { timeout: 5000 });
    console.log('✅ Server is running\n');
  } catch (error) {
    console.log('❌ Server is not running. Please start the server first.');
    console.log('   Run: npm run dev');
    process.exit(1);
  }

  // Run test suites
  await testHealthEndpoints();
  
  const documentId = await testDocumentEndpoints();
  
  await testAnalysisEndpoints(documentId);
  await testChatEndpoints(documentId);
  await testUserEndpoints();
  await testErrorHandling();

  // Summary
  console.log('\n📊 Test Summary');
  console.log('================');
  console.log(`Total Tests: ${testResults.total}`);
  console.log(`✅ Passed: ${testResults.passed}`);
  console.log(`❌ Failed: ${testResults.failed}`);
  console.log(`📈 Success Rate: ${((testResults.passed / testResults.total) * 100).toFixed(1)}%`);

  if (testResults.failed > 0) {
    console.log('\n❌ Failed Tests:');
    testResults.errors.forEach(error => {
      console.log(`   • ${error.name}: ${error.details}`);
    });
  }

  console.log(`\n🏁 Tests completed at ${new Date().toISOString()}`);
  
  // Exit with appropriate code
  process.exit(testResults.failed > 0 ? 1 : 0);
}

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Run tests
runTests().catch(error => {
  console.error('Test runner failed:', error);
  process.exit(1);
});