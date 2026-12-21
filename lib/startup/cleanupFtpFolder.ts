/*
 * Copyright (c) 2014-2026 Bjoern Kimminich & the OWASP Juice Shop contributors.
 * SPDX-License-Identifier: MIT
 */

import path from 'node:path'
import { readdir, rm } from 'node:fs/promises'
import logger from '../logger'
import * as utils from '../utils'

const cleanupFtpFolder = async () => {
  for (const folder of ['ftp', 'orders']) {
    try {
      const files = (await readdir(folder)).filter((filename) => filename.endsWith('.pdf'))
      for (const filename of files) {
        await rm(path.join(folder, filename), { force: true, recursive: true })
      }
    } catch (err) {
      logger.warn(`Error listing PDF files in /${folder} folder: ` + utils.getErrorMessage(err))
    }
  }
}
export default cleanupFtpFolder
