const { Octokit } = require('@octokit/rest')
const fs = require('fs')
const path = require('path')

async function uploadImage(filePath, token, repo, branch = 'main', basePath = '') {
  const octokit = new Octokit({ auth: token })

  const [owner, repoName] = repo.split('/')
  const fileName = path.basename(filePath)
  const fileBuffer = fs.readFileSync(filePath)
  const base64Content = fileBuffer.toString('base64')

  const remotePath = basePath ? `${basePath}/${fileName}` : fileName

  const { data } = await octokit.repos.createOrUpdateFileContents({
    owner,
    repo: repoName,
    path: remotePath,
    message: `Upload ${fileName}`,
    content: base64Content,
    branch,
  })

  const rawUrl = `https://raw.githubusercontent.com/${owner}/${repoName}/${branch}/${remotePath}`

  return {
    fileName,
    remotePath,
    rawUrl,
    sha: data.content.sha,
  }
}

async function uploadImageData({ fileName, content, token, repo, branch = 'main', basePath = '' }) {
  const octokit = new Octokit({ auth: token })

  const [owner, repoName] = repo.split('/')
  const remotePath = basePath ? `${basePath}/${fileName}` : fileName

  const { data } = await octokit.repos.createOrUpdateFileContents({
    owner,
    repo: repoName,
    path: remotePath,
    message: `Upload ${fileName}`,
    content,
    branch,
  })

  const rawUrl = `https://raw.githubusercontent.com/${owner}/${repoName}/${branch}/${remotePath}`

  return {
    fileName,
    remotePath,
    rawUrl,
    sha: data.content.sha,
  }
}

module.exports = { uploadImage, uploadImageData }
