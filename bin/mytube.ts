#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { MytubeStack } from '../lib/mytube-stack';

const app = new cdk.App();
new MytubeStack(app, 'MytubeStack', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
});
