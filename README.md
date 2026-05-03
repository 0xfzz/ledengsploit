<p align="center">
  <img src="logo/logo.png" alt="ledengsploit" width="160"/>
  <h1 align="center">ledengsploit</h1>
</p>

An Interactive Pentest Pipeline made for penetration testers to use in their daily pentesting activities.
## Definition
ledengsploit is from word "ledeng" (Javanese as "water pipe") and "sploit" (Exploit). In Javanese, "ledeng" refers to a water pipe, which is used to transport water from one place to another. This is similar to how ledengsploit transports data from one tool to another.

## How it works
The core idea is to have a central pipeline engine that can run various tools in a defined sequence. Each tool can take input data, process it, and produce output data that can be fed into the next tool in the pipeline. The system is designed to be flexible and extensible, allowing users to easily add new tools and define custom pipelines.

Pentester can create their own workflow and define pipelines for different stages of a pentest, such as reconnaissance, scanning, exploitation, and post-exploitation.

There are multiple pipeline types such as:
<img src="images/pipelines.png" alt="pipelines" width="100%"/>
1.  **Pre-processor Pipeline**
    This pipeline is used to process the input data before it is passed to the standard pipeline.
2.  **Standard Pipeline**
    This pipeline is used to run the main pipeline and you can add multiple pipeline with this type such as Recon Pipeline, VulnScan Pipeline, Exploit Pipeline, etc.
3.  **Post-processor Pipeline**
    This pipeline is used to process the output data after it is passed to the standard pipeline.

### How to run ledengsploit (Soon)
