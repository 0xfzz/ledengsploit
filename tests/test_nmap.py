import nmap

nm = nmap.PortScanner()
nm.scan('192.168.18.112', '1-1000', '-sT -sV -Pn --script=vulners')
print(nm.command_line())
print(nm.all_hosts())